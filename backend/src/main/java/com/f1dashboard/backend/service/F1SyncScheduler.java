package com.f1dashboard.backend.service;

import java.time.Year;
import java.time.Instant;
import java.util.Collection;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import com.f1dashboard.backend.dto.OpenF1DriverDto;
import com.f1dashboard.backend.model.DriverIdentity;
import com.f1dashboard.backend.model.DriverResult;
import com.f1dashboard.backend.model.DriverStanding;
import com.f1dashboard.backend.model.Lap;
import com.f1dashboard.backend.model.RaceResult;
import com.f1dashboard.backend.model.RaceWeekend;
import com.f1dashboard.backend.model.TeamStanding;
import com.f1dashboard.backend.repository.DriverIdentityRepository;
import com.f1dashboard.backend.repository.RaceResultRepository;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class F1SyncScheduler {

    private static final String PLACEHOLDER_NAME = "^Driver \\d+$";

    private final OpenF1Service openF1Service;
    private final F1DataWriter dataWriter;
    private final DriverIdentityRepository identityRepo;
    private final RaceResultRepository raceResultRepo;
    private final AtomicBoolean syncRunning = new AtomicBoolean(false);
    private volatile SyncRunStatus syncRunStatus = new SyncRunStatus("IDLE", null, null, "No sync run yet.");

    @Value("${f1.season.year:2027}")
    private int configuredSeasonYear;

    public F1SyncScheduler(OpenF1Service openF1Service, F1DataWriter dataWriter,
            DriverIdentityRepository identityRepo, RaceResultRepository raceResultRepo) {
        this.openF1Service = openF1Service;
        this.dataWriter = dataWriter;
        this.identityRepo = identityRepo;
        this.raceResultRepo = raceResultRepo;
    }

    public boolean reserveSyncRun() {
        if (!syncRunning.compareAndSet(false, true)) {
            return false;
        }
        syncRunStatus = new SyncRunStatus("RUNNING", Instant.now(), null, "Sync accepted and queued.");
        return true;
    }

    public void cancelReservedSync(String reason) {
        syncRunStatus = new SyncRunStatus("FAILED", syncRunStatus.startedAt(), Instant.now(), reason);
        syncRunning.set(false);
    }

    public SyncRunStatus getSyncRunStatus() {
        return syncRunStatus;
    }

    @Async
    public void syncDataPipeline() {
        if (!syncRunning.get()) {
            log.warn("Ignoring sync execution without a reserved run slot.");
            return;
        }
        log.info("Starting background F1 data sync...");
        List<SyncStepResult<?>> steps = new ArrayList<>();
        Instant startedAt = syncRunStatus.startedAt();
        try {
            SyncStepResult<List<RaceResult>> calendar = runStep("Calendar and results", this::syncCalendarAndResults);
            steps.add(calendar);
            List<RaceResult> currentWeekendResults = calendar.value() == null ? List.of() : calendar.value();
            steps.add(runStep("Driver identities", () -> syncDriverIdentities()));
            steps.add(runStep("Driver standings", this::syncDriverStandings));
            steps.add(runStep("Team standings", this::syncTeamStandings));
            steps.add(runStep("Lap telemetry", () -> syncLaps(currentWeekendResults)));

            long failed = steps.stream().filter(step -> step.outcome().equals("FAILED")).count();
            long empty = steps.stream().filter(step -> step.outcome().equals("EMPTY")).count();
            long succeeded = steps.size() - failed - empty;
            String state = failed > 0 ? "COMPLETED_WITH_ERRORS" : "COMPLETED";
            String summary = succeeded + " steps completed, " + empty + " empty/skipped, " + failed + " failed.";
            syncRunStatus = new SyncRunStatus(state, startedAt, Instant.now(), summary);
            log.info("F1 sync {}: {}", state, summary);
        } catch (Exception e) {
            syncRunStatus = new SyncRunStatus("FAILED", startedAt, Instant.now(), e.getMessage());
            log.error("F1 background database update failed.", e);
        } finally {
            syncRunning.set(false);
        }
    }

    private <T> SyncStepResult<T> runStep(String name, Supplier<T> action) {
        long started = System.currentTimeMillis();
        try {
            T value = action.get();
            String outcome = value == null || (value instanceof Collection<?> collection && collection.isEmpty())
                    || (Boolean.FALSE.equals(value)) ? "EMPTY" : "SUCCEEDED";
            log.info("Sync step '{}' {} in {}ms", name, outcome, System.currentTimeMillis() - started);
            return new SyncStepResult<>(name, outcome, value);
        } catch (Exception e) {
            log.error("Sync step '{}' FAILED in {}ms", name, System.currentTimeMillis() - started, e);
            return new SyncStepResult<>(name, "FAILED", null);
        }
    }

    public record SyncRunStatus(String state, Instant startedAt, Instant finishedAt, String summary) {}

    private record SyncStepResult<T>(String name, String outcome, T value) {}

    /**
     * Learns names/teams for drivers missing from the latest session (substitutes),
     * using the driver list of a past Race session they took part in. Only calls
     * the API
     * when an unknown driver number shows up in a stored race classification.
     */
    public boolean syncDriverIdentities() {
        try {
            List<RaceResult> races = raceResultRepo.findAll().stream()
                    .filter(r -> r != null
                            && r.getSessionKey() != null
                            && "Race".equalsIgnoreCase(r.getSessionName()))
                    .sorted(Comparator.comparing((RaceResult r) -> r.getSessionKey()).reversed())
                    .toList();

            Set<Integer> known = identityRepo.findAll().stream()
                    .filter(identity -> identity != null)
                    .map(identity -> identity.getDriverNumber())
                    .collect(Collectors.toSet());

            Set<Integer> missing = new HashSet<>();
            for (RaceResult race : races) {
                List<DriverResult> classification = race.getClassification();
                if (classification == null) {
                    continue;
                }

                for (DriverResult result : classification) {
                    if (result != null && result.getDriverNumber() != null
                            && !known.contains(result.getDriverNumber())) {
                        missing.add(result.getDriverNumber());
                    }
                }
            }

            for (RaceResult race : races) {
                if (missing.isEmpty()) {
                    break;
                }

                List<DriverResult> classification = race.getClassification();
                if (classification == null) {
                    continue;
                }

                boolean hasMissing = classification.stream()
                        .filter(Objects::nonNull)
                        .anyMatch(result -> result.getDriverNumber() != null
                                && missing.contains(result.getDriverNumber()));
                if (!hasMissing) {
                    continue;
                }

                List<OpenF1DriverDto> sessionDrivers = openF1Service.fetchDriversForSession(race.getSessionKey());
                if (sessionDrivers == null || sessionDrivers.isEmpty()) {
                    continue;
                }

                List<DriverIdentity> found = new ArrayList<>();
                for (OpenF1DriverDto driver : sessionDrivers) {
                    if (driver == null || driver.getDriverNumber() == null
                            || driver.getFullName() == null) {
                        continue;
                    }

                    found.add(new DriverIdentity(
                            driver.getDriverNumber(),
                            driver.getFullName(),
                            driver.getTeamName() != null ? driver.getTeamName() : "Unknown",
                            driver.getTeamColour() != null ? driver.getTeamColour() : "#999999",
                            driver.getHeadshotUrl()));
                    missing.remove(driver.getDriverNumber());
                }

                if (!found.isEmpty()) {
                    identityRepo.saveAll(found);
                }
            }

            if (!missing.isEmpty()) {
                log.warn("No identity found for driver numbers {}. Backfill the meetings they raced in.", missing);
            }
            return true;
        } catch (Exception e) {
            throw new IllegalStateException("Driver identity sync failed; existing identities untouched.", e);
        }
    }

    public boolean syncDriverStandings() {
        try {
            List<DriverStanding> drivers = openF1Service.fetchDriverStandings();
            if (drivers != null && !drivers.isEmpty()) {
                applyIdentities(drivers);
                dataWriter.writeDriverStandings(drivers);
                log.info("Successfully updated driver standings.");
                return true;
            } else {
                log.warn("Driver standings API returned empty. Retaining existing database records.");
                return false;
            }
        } catch (Exception e) {
            throw new IllegalStateException("Driver standings sync failed; existing records untouched.", e);
        }
    }

    /**
     * Remembers every real driver identity, and fills placeholder rows from what we
     * remember.
     */
    private void applyIdentities(List<DriverStanding> drivers) {
        Map<Integer, DriverIdentity> known = identityRepo.findAll().stream()
                .filter(identity -> identity != null)
                .collect(Collectors.toMap(
                        identity -> identity.getDriverNumber(),
                        identity -> identity,
                        (first, ignored) -> first));

        List<DriverIdentity> fresh = new ArrayList<>();
        for (DriverStanding driver : drivers) {
            if (driver == null) {
                continue;
            }

            boolean placeholder = driver.getDriverName() == null
                    || driver.getDriverName().matches(PLACEHOLDER_NAME);

            if (!placeholder) {
                fresh.add(new DriverIdentity(
                        driver.getDriverNumber(),
                        driver.getDriverName(),
                        driver.getTeamName(),
                        driver.getTeamColor(),
                        driver.getHeadshotUrl()));
                continue;
            }

            DriverIdentity identity = known.get(driver.getDriverNumber());
            if (identity != null) {
                driver.setDriverName(identity.getDriverName());
                driver.setTeamName(identity.getTeamName());
                driver.setTeamColor(identity.getTeamColor());
                driver.setHeadshotUrl(identity.getHeadshotUrl());
            }
        }

        if (!fresh.isEmpty()) {
            identityRepo.saveAll(fresh);
        }
    }

    public boolean syncTeamStandings() {
        try {
            List<TeamStanding> teams = openF1Service.fetchTeamStandings();
            if (teams != null && !teams.isEmpty()) {
                dataWriter.writeTeamStandings(teams);
                log.info("Successfully updated team standings.");
                return true;
            } else {
                log.warn("Team standings API returned empty. Retaining existing database records.");
                return false;
            }
        } catch (Exception e) {
            throw new IllegalStateException("Team standings sync failed; existing records untouched.", e);
        }
    }

    public List<RaceResult> syncCalendarAndResults() {
        try {
            int currentYear = Year.now().getValue();
            int seasonYear = configuredSeasonYear > 0 ? configuredSeasonYear : currentYear;
            Set<Integer> calendarYears = new java.util.TreeSet<>(List.of(currentYear, currentYear + 1, seasonYear));

            int weekendCount = 0;
            for (Integer year : calendarYears) {
                List<RaceWeekend> weekends = openF1Service.getCachedWeekends(year);
                weekendCount += weekends == null ? 0 : weekends.size();
                log.info("Calendar validation complete for {}. Total weekends tracked: {}",
                        year, weekends == null ? 0 : weekends.size());
            }

            List<RaceResult> weekendResults = openF1Service.getCachedWeekendResults(null);
            if (weekendResults == null) {
                weekendResults = List.of();
            }

            log.info("Season calendars checked for {} weekend entries; synchronized {} session classifications.",
                    weekendCount, weekendResults.size());
            return weekendResults;
        } catch (Exception e) {
            throw new IllegalStateException("Calendar/results sync failed.", e);
        }
    }

    public boolean syncLaps(List<RaceResult> currentWeekendResults) {
        try {
            if (currentWeekendResults == null || currentWeekendResults.isEmpty()) {
                log.warn("No current weekend results available. Skipping lap sync.");
                return false;
            }

            List<Integer> currentSessionKeys = currentWeekendResults.stream()
                    .filter(Objects::nonNull)
                    .map(result -> result.getSessionKey())
                    .filter(Objects::nonNull)
                    .toList();

            for (RaceResult result : currentWeekendResults) {
                if (result == null) {
                    continue;
                }

                String sessionName = result.getSessionName();
                if (sessionName != null && !sessionName.toLowerCase().contains("practice")
                        && result.getSessionKey() != null) {
                    List<Lap> lapsSynced = openF1Service.getCachedSessionLaps(result.getSessionKey());
                    int lapCount = lapsSynced == null ? 0 : lapsSynced.size();
                    log.info("Synced {} laps for {} (Key: {})", lapCount, sessionName,
                            result.getSessionKey());
                }
            }

            dataWriter.evictStaleLaps(currentSessionKeys);
            return true;
        } catch (Exception e) {
            throw new IllegalStateException("Lap sync failed; existing lap records untouched.", e);
        }
    }

    @Async
    public void backfillMeeting(int meetingKey) {
        try {
            List<RaceResult> results = openF1Service.getCachedWeekendResults(meetingKey, true);
            if (results == null || results.isEmpty()) {
                log.warn("No results found for meeting {}", meetingKey);
                return;
            }

            int lapsSyncedCount = 0;
            for (RaceResult result : results) {
                if (result == null) {
                    continue;
                }

                String sessionName = result.getSessionName();
                if (sessionName != null && !sessionName.toLowerCase().contains("practice")
                        && result.getSessionKey() != null) {
                    List<Lap> laps = openF1Service.getCachedSessionLaps(result.getSessionKey());
                    if (laps != null) {
                        lapsSyncedCount += laps.size();
                        log.info("Backfilled {} laps for {} (Key: {})", laps.size(), sessionName,
                                result.getSessionKey());
                    }
                }
            }

            log.info("Backfilled meeting {}: {} sessions, {} laps.", meetingKey, results.size(),
                    lapsSyncedCount);
        } catch (Exception e) {
            log.error("Backfill failed for meeting {}", meetingKey, e);
        }
    }
}
