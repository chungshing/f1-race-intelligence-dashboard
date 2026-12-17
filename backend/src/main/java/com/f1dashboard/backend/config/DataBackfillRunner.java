package com.f1dashboard.backend.config;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import com.f1dashboard.backend.dto.OpenF1SessionDto;
import com.f1dashboard.backend.model.Lap;
import com.f1dashboard.backend.model.RaceResult;
import com.f1dashboard.backend.repository.RaceResultRepository;
import com.f1dashboard.backend.service.OpenF1Service;

import lombok.extern.slf4j.Slf4j;

@Component
@Profile("backfill")
@Slf4j
public class DataBackfillRunner implements CommandLineRunner {

    private final OpenF1Service openF1Service;
    private final RestClient restClient;
    private final RaceResultRepository raceResultRepository;
    @Value("${f1.season.year:2027}")
    private int configuredSeasonYear;

    @Value("${openf1.api.baseUrl:https://api.openf1.org/v1}")
    private String openF1BaseUrl;

    public DataBackfillRunner(OpenF1Service openF1Service,
            RestClient restClient,
            RaceResultRepository raceResultRepository) {
        this.openF1Service = openF1Service;
        this.restClient = restClient;
        this.raceResultRepository = raceResultRepository;
    }

    @Override
    public void run(String... args) throws Exception {
        int year = resolveYear(args);
        log.info(">>> Starting full historical season backfill for {}...", year);

        try {
            Set<Integer> raceMeetingKeys = openF1Service.getCachedWeekends(year).stream()
                    .map(weekend -> weekend.getMeetingKey())
                    .filter(java.util.Objects::nonNull)
                    .collect(Collectors.toSet());
            if (raceMeetingKeys.isEmpty()) {
                log.warn("No active Grand Prix meetings found for {}; nothing to resync.", year);
                return;
            }
            String url = openF1BaseUrl + "/sessions?year=" + year;
            OpenF1SessionDto[] sessions = restClient.get()
                    .uri(url)
                    .retrieve()
                    .body(OpenF1SessionDto[].class);

            if (sessions == null || sessions.length == 0) {
                log.warn("No historical sessions found for {}.", year);
                return;
            }

            log.info("Found {} total historical sessions to evaluate.", sessions.length);
            Instant now = Instant.now();

            for (OpenF1SessionDto session : sessions) {
                Integer sessionKey = session.getSession_key();
                if (sessionKey == null || session.getMeeting_key() == null
                        || !raceMeetingKeys.contains(session.getMeeting_key())
                        || Boolean.TRUE.equals(session.getIs_cancelled())) {
                    continue;
                }

                if (session.getDate_start() != null) {
                    try {
                        Instant sessionStart = OffsetDateTime.parse(session.getDate_start()).toInstant();
                        if (sessionStart.isAfter(now)) {
                            continue;
                        }
                    } catch (Exception dateEx) {
                        log.warn("Skipping session {} because its start date could not be parsed.", sessionKey);
                        continue;
                    }
                }

                log.info("Backfilling missing data: {} - [Key: {}] ({})",
                        session.getCountry_name(), sessionKey, session.getSession_name());

                List<RaceResult> results = openF1Service.fetchRaceResults(sessionKey);

                if (!results.isEmpty()) {
                    RaceResult fetched = results.get(0);
                    boolean strategySession = isStrategySession(fetched.getSessionName());

                    raceResultRepository.findById(sessionKey).ifPresentOrElse(existing -> {

                        // Preserve existing data if the API returns empty payloads
                        if (fetched.getClassification() == null || fetched.getClassification().isEmpty()) {
                            fetched.setClassification(existing.getClassification());
                        }

                        if (strategySession) {
                            if (fetched.getPitStops() == null || fetched.getPitStops().isEmpty()) {
                                fetched.setPitStops(existing.getPitStops());
                            }
                            if (fetched.getStints() == null || fetched.getStints().isEmpty()) {
                                fetched.setStints(existing.getStints());
                            }
                        } else {
                            fetched.setPitStops(List.of());
                            fetched.setStints(List.of());
                        }

                        if (fetched.getWeather() == null || fetched.getWeather().isEmpty()) {
                            fetched.setWeather(existing.getWeather());
                        }
                        if (fetched.getRaceControl() == null || fetched.getRaceControl().isEmpty()) {
                            fetched.setRaceControl(existing.getRaceControl());
                        }
                        if (fetched.getStartingGrid() == null || fetched.getStartingGrid().isEmpty()) {
                            fetched.setStartingGrid(existing.getStartingGrid());
                        }

                        raceResultRepository.save(fetched);

                    }, () -> {
                        raceResultRepository.save(fetched);
                    });
                }

                // Refresh telemetry used by qualifying pace/replay and race/sprint views.
                // OpenF1Service merges by (session, driver, lap), preserving populated values
                // when a refreshed payload contains null fields.
                if (isTelemetrySession(session.getSession_name())) {
                    List<Lap> laps = openF1Service.fetchSessionLapTelemetry(sessionKey);
                    log.info("Refreshed {} laps for {} (Key: {})", laps.size(),
                            session.getSession_name(), sessionKey);
                }

                Thread.sleep(2500);
            }

            log.info(">>> {} season session backfill completed successfully!", year);
        } catch (Exception e) {
            log.error("Critical error during initial session backfill routine", e);
        }
    }

    private int resolveYear(String... args) {
        for (String arg : args) {
            if (arg != null && arg.startsWith("--year=")) {
                return Integer.parseInt(arg.substring("--year=".length()));
            }
        }
        return configuredSeasonYear > 0 ? configuredSeasonYear : java.time.Year.now().getValue();
    }

    private boolean isStrategySession(String sessionName) {
        return sessionName != null && ("Race".equalsIgnoreCase(sessionName.trim())
                || "Sprint".equalsIgnoreCase(sessionName.trim())
                || "Sprint Race".equalsIgnoreCase(sessionName.trim()));
    }

    private boolean isTelemetrySession(String sessionName) {
        return sessionName != null && ("Qualifying".equalsIgnoreCase(sessionName.trim())
                || "Sprint Qualifying".equalsIgnoreCase(sessionName.trim())
                || isStrategySession(sessionName));
    }
}
