package com.f1dashboard.backend.service;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Supplier;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;

import com.f1dashboard.backend.dto.OpenF1ChampionshipDto;
import com.f1dashboard.backend.dto.OpenF1DriverDto;
import com.f1dashboard.backend.dto.OpenF1LapDto;
import com.f1dashboard.backend.dto.OpenF1MeetingDto;
import com.f1dashboard.backend.dto.OpenF1RaceControlDto;
import com.f1dashboard.backend.dto.OpenF1SessionDto;
import com.f1dashboard.backend.dto.OpenF1SessionResultDto;
import com.f1dashboard.backend.dto.OpenF1StartingGridDto;
import com.f1dashboard.backend.dto.OpenF1TeamChampionshipDto;
import com.f1dashboard.backend.dto.OpenF1WeatherDto;
import com.f1dashboard.backend.model.DriverResult;
import com.f1dashboard.backend.model.DriverStanding;
import com.f1dashboard.backend.model.Lap;
import com.f1dashboard.backend.model.LapId;
import com.f1dashboard.backend.model.PitStop;
import com.f1dashboard.backend.model.RaceControlEvent;
import com.f1dashboard.backend.model.RaceResult;
import com.f1dashboard.backend.model.RaceSession;
import com.f1dashboard.backend.model.RaceWeekend;
import com.f1dashboard.backend.model.StartingGridEntry;
import com.f1dashboard.backend.model.Stint;
import com.f1dashboard.backend.model.TeamStanding;
import com.f1dashboard.backend.model.WeatherSnapshot;
import com.f1dashboard.backend.repository.DriverStandingRepository;
import com.f1dashboard.backend.repository.LapRepository;
import com.f1dashboard.backend.repository.RaceResultRepository;
import com.f1dashboard.backend.repository.RaceWeekendRepository;
import com.f1dashboard.backend.repository.TeamStandingRepository;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class OpenF1Service {

    @Value("${openf1.api.baseUrl:https://api.openf1.org/v1}")
    private String openF1BaseUrl;

    @Value("${lap.refresh.window.hours:36}")
    private int lapRefreshWindowHours;

    private final RestClient restClient;
    private final RaceWeekendRepository raceWeekendRepository;
    private final RaceResultRepository raceResultRepository;
    private final DriverStandingRepository driverRepo;
    private final TeamStandingRepository teamRepo;
    private final LapRepository lapRepository;

    public OpenF1Service(RestClient restClient,
            RaceWeekendRepository raceWeekendRepository,
            RaceResultRepository raceResultRepository,
            DriverStandingRepository driverRepo,
            TeamStandingRepository teamRepo,
            LapRepository lapRepository) {
        this.restClient = restClient;
        this.raceWeekendRepository = raceWeekendRepository;
        this.raceResultRepository = raceResultRepository;
        this.driverRepo = driverRepo;
        this.teamRepo = teamRepo;
        this.lapRepository = lapRepository;
    }

    private <T> T get(String url, Class<T> responseType) {
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                return restClient.get()
                        .uri(url)
                        .retrieve()
                        .body(responseType);
            } catch (RestClientException e) {
                if (attempt == 2 || !isRetryable(e)) {
                    throw e;
                }
                log.warn("Retrying transient OpenF1 request after attempt {}: {}", attempt, url);
                try {
                    Thread.sleep(Duration.ofMillis(750).toMillis());
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw e;
                }
            }
        }
        return null;
    }

    private boolean isRetryable(RestClientException exception) {
        if (exception instanceof ResourceAccessException) {
            return true;
        }
        if (exception instanceof RestClientResponseException response) {
            return response.getStatusCode().is5xxServerError()
                    || response.getStatusCode().value() == 429;
        }
        return false;
    }

    private void delayBetweenRequests() {
        try {
            Thread.sleep(2500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            log.warn("API request delay spacing was interrupted");
        }
    }

    private <T> List<T> withCacheFallback(String label, Supplier<List<T>> liveFetch, Supplier<List<T>> cachedFallback) {
        try {
            return liveFetch.get();
        } catch (RestClientException e) {
            log.warn("{} unavailable due to OpenF1 race weekend restrictions. Loading cached data from DB.", label);
            return cachedFallback.get();
        }
    }

    public List<RaceWeekend> getCachedWeekends(int year) {
        log.info("Validating race calendar for year {} with live data source...", year);
        RaceCalendarSnapshot snapshot = fetchRaceCalendar(year);

        if (!snapshot.available()) {
            log.warn("Live calendar fetch was unavailable or empty. Falling back to local records for {}.", year);
            return raceWeekendRepository.findByYear(year);
        }

        if (!snapshot.weekends().isEmpty()) {
            raceWeekendRepository.saveAll(snapshot.weekends());
        }

        Set<Integer> staleTestingKeys = raceWeekendRepository.findByYear(year).stream()
                .filter(Objects::nonNull)
                .filter(weekend -> !hasGrandPrixSession(weekend.getSessions()))
                .map(weekend -> weekend.getMeetingKey())
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        staleTestingKeys.addAll(snapshot.cancelledMeetingKeys());
        if (!staleTestingKeys.isEmpty()) {
            log.info("Removing {} confirmed non-race or cancelled meetings from year {}.",
                    staleTestingKeys.size(), year);
            raceWeekendRepository.deleteAllById(staleTestingKeys);
        }

        return raceWeekendRepository.findByYear(year);
    }

    public List<DriverStanding> fetchDriverStandings() {
        return withCacheFallback(
                "Driver standings",
                () -> {
                    String championshipUrl = openF1BaseUrl + "/championship_drivers?session_key=latest";
                    String driversUrl = openF1BaseUrl + "/drivers?session_key=latest";

                    delayBetweenRequests();
                    OpenF1ChampionshipDto[] standings = get(championshipUrl,
                            OpenF1ChampionshipDto[].class);

                    delayBetweenRequests();
                    OpenF1DriverDto[] drivers = get(driversUrl, OpenF1DriverDto[].class);

                    if (standings == null || standings.length == 0)
                        return List.of();

                    log.info("Driver standings fetched for session_key={}", standings[0].getSessionKey());

                    if (drivers == null || drivers.length == 0)
                        return mapWithoutEnrichment(standings);

                    Map<Integer, OpenF1DriverDto> driverMap = Arrays.stream(drivers)
                            .filter(Objects::nonNull)
                            .collect(Collectors.toMap(d -> d.getDriverNumber(), d -> d, (a, b) -> a));

                    return Arrays.stream(standings)
                            .map(s -> {
                                OpenF1DriverDto d = driverMap.get(s.getDriverNumber());
                                return new DriverStanding(
                                        s.getPositionCurrent(),
                                        s.getPositionStart() != null ? s.getPositionStart() : s.getPositionCurrent(),
                                        s.getPositionsGained(),
                                        d != null ? d.getFullName() : "Driver " + s.getDriverNumber(),
                                        d != null ? d.getTeamName() : "Unknown",
                                        s.getPointsCurrent(),
                                        s.getPointsStart() != null ? s.getPointsStart() : s.getPointsCurrent(),
                                        s.getPointsEarned(),
                                        s.getDriverNumber(),
                                        d != null ? d.getTeamColour() : "#999999",
                                        d != null ? d.getHeadshotUrl() : null);
                            })
                            .sorted(Comparator.comparingInt((DriverStanding standing) -> standing.getPosition()))
                            .toList();
                },
                () -> driverRepo.findAll().stream()
                        .sorted(Comparator.comparingInt((DriverStanding standing) -> standing.getPosition()))
                        .toList());
    }

    public List<TeamStanding> fetchTeamStandings() {
        return withCacheFallback(
                "Team standings",
                () -> {
                    String url = openF1BaseUrl + "/championship_teams?session_key=latest";
                    delayBetweenRequests();
                    OpenF1TeamChampionshipDto[] teams = get(url,
                            OpenF1TeamChampionshipDto[].class);

                    if (teams == null || teams.length == 0)
                        return List.of();

                    String driversUrl = openF1BaseUrl + "/drivers?session_key=latest";
                    delayBetweenRequests();
                    OpenF1DriverDto[] drivers = get(driversUrl, OpenF1DriverDto[].class);

                    Map<String, String> teamColorMap = drivers == null ? Map.of()
                            : Arrays.stream(drivers)
                                    .filter(Objects::nonNull)
                                    .filter(d -> d.getTeamName() != null && d.getTeamColour() != null)
                                    .collect(Collectors.toMap(
                                            d -> d.getTeamName(),
                                            d -> d.getTeamColour().replaceFirst("^#", ""),
                                            (a, b) -> a));

                    return Arrays.stream(teams)
                            .map(t -> new TeamStanding(
                                    t.getPositionCurrent(),
                                    t.getPositionStart() != null ? t.getPositionStart() : t.getPositionCurrent(),
                                    t.getPositionsGained(),
                                    t.getTeamName(),
                                    t.getPointsCurrent(),
                                    t.getPointsStart() != null ? t.getPointsStart() : t.getPointsCurrent(),
                                    t.getPointsEarned(),
                                    teamColorMap.getOrDefault(t.getTeamName(), "999999")))
                            .sorted(Comparator.comparingInt((TeamStanding standing) -> standing.getPosition()))
                            .toList();
                },
                () -> teamRepo.findAll().stream()
                        .sorted(Comparator.comparingInt((TeamStanding standing) -> standing.getPosition()))
                        .toList());
    }

    public List<OpenF1DriverDto> fetchDriversForSession(int sessionKey) {
        try {
            delayBetweenRequests();
            OpenF1DriverDto[] drivers = get(
                    openF1BaseUrl + "/drivers?session_key=" + sessionKey, OpenF1DriverDto[].class);
            return drivers == null ? List.of() : Arrays.asList(drivers);
        } catch (Exception e) {
            log.warn("Could not fetch drivers for session {}", sessionKey, e);
            return List.of();
        }
    }

    public List<RaceWeekend> fetchRaceWeekends(int year) {
        return fetchRaceCalendar(year).weekends();
    }

    private RaceCalendarSnapshot fetchRaceCalendar(int year) {
        try {
            String sessionUrl = openF1BaseUrl + "/sessions?year=" + year;
            delayBetweenRequests();
            OpenF1SessionDto[] sessions = get(sessionUrl, OpenF1SessionDto[].class);

            if (sessions == null || sessions.length == 0)
                return new RaceCalendarSnapshot(List.of(), Set.of(), false);

            OpenF1MeetingDto[] meetings = null;
            try {
                String meetingUrl = openF1BaseUrl + "/meetings?year=" + year;
                delayBetweenRequests();
                meetings = get(meetingUrl, OpenF1MeetingDto[].class);
            } catch (Exception e) {
                log.warn("Meeting metadata unavailable for year {}; keeping calendar without images.", year, e);
            }

            Map<Integer, OpenF1MeetingDto> meetingMap = (meetings == null) ? Map.of()
                    : Arrays.stream(meetings)
                            .filter(Objects::nonNull)
                            .filter(meeting -> meeting.getMeeting_key() != null)
                            .collect(Collectors.toMap(m -> m.getMeeting_key(), m -> m, (m1, m2) -> m1));

            Map<Integer, List<OpenF1SessionDto>> grouped = Arrays.stream(sessions)
                    .filter(Objects::nonNull)
                    .filter(session -> session.getMeeting_key() != null)
                    .collect(Collectors.groupingBy(session -> session.getMeeting_key()));

            Set<Integer> cancelledMeetingKeys = grouped.entrySet().stream()
                    .filter(entry -> entry.getValue().stream().anyMatch(session -> isGrandPrixSession(session.getSession_name())))
                    .filter(entry -> entry.getValue().stream()
                            .filter(session -> isGrandPrixSession(session.getSession_name()))
                            .allMatch(session -> Boolean.TRUE.equals(session.getIs_cancelled())))
                    .map(entry -> entry.getKey())
                    .collect(Collectors.toSet());

            List<RaceWeekend> weekends = grouped.entrySet().stream()
                    .filter(entry -> entry.getValue().stream()
                            .anyMatch(session -> isGrandPrixSession(session.getSession_name())
                                    && !Boolean.TRUE.equals(session.getIs_cancelled())))
                    .map(entry -> {
                        List<OpenF1SessionDto> list = entry.getValue().stream()
                                .filter(session -> !Boolean.TRUE.equals(session.getIs_cancelled()))
                                .filter(session -> session.getSession_name() != null)
                                .toList();
                        if (list.isEmpty()) {
                            return null;
                        }
                        OpenF1SessionDto first = list.get(0);

                        OpenF1MeetingDto meetingDetails = meetingMap.get(entry.getKey());
                        String circuitImg = (meetingDetails != null) ? meetingDetails.getCircuit_image() : null;
                        String countryFlg = (meetingDetails != null) ? meetingDetails.getCountry_flag() : null;
                        String circuitTyp = (meetingDetails != null) ? meetingDetails.getCircuit_type() : null;

                        List<RaceSession> mappedSessions = list.stream()
                                .map(s -> new RaceSession(s.getSession_name(), s.getSession_type(), s.getDate_start(),
                                        s.getDate_end()))
                                .sorted(Comparator.comparing((RaceSession session) -> session.getDateStart(),
                                        Comparator.nullsLast((left, right) -> left.compareTo(right))))
                                .toList();

                        return new RaceWeekend(
                                entry.getKey(),
                                first.getCountry_name(),
                                first.getCircuit_short_name(),
                                year,
                                circuitImg,
                                countryFlg,
                                circuitTyp,
                                mappedSessions);
                    })
                    .filter(Objects::nonNull)
                    .sorted(Comparator.comparing(OpenF1Service::firstSessionStart,
                            Comparator.nullsLast(Comparator.naturalOrder())))
                    .toList();
            return new RaceCalendarSnapshot(weekends, cancelledMeetingKeys, true);
        } catch (Exception e) {
            log.warn("Race calendar unavailable", e);
            return new RaceCalendarSnapshot(List.of(), Set.of(), false);
        }
    }

    private static boolean isGrandPrixSession(String sessionName) {
        if (sessionName == null) {
            return false;
        }
        String normalized = sessionName.trim();
        return normalized.equalsIgnoreCase("Race")
                || normalized.equalsIgnoreCase("Sprint")
                || normalized.equalsIgnoreCase("Sprint Race");
    }

    private static boolean isStrategySession(String sessionName) {
        return isGrandPrixSession(sessionName);
    }

    private static boolean hasGrandPrixSession(List<RaceSession> sessions) {
        return sessions != null && sessions.stream()
                .anyMatch(session -> session != null && isGrandPrixSession(session.getSessionName()));
    }

    private static String firstSessionStart(RaceWeekend weekend) {
        return weekend.getSessions() == null ? null : weekend.getSessions().stream()
                .filter(Objects::nonNull)
                .map(session -> session.getDateStart())
                .filter(Objects::nonNull)
                .min(Comparator.naturalOrder())
                .orElse(null);
    }

    private record RaceCalendarSnapshot(List<RaceWeekend> weekends, Set<Integer> cancelledMeetingKeys,
            boolean available) {
        private RaceCalendarSnapshot {
            weekends = List.copyOf(weekends);
            cancelledMeetingKeys = Set.copyOf(cancelledMeetingKeys);
        }
    }

    public List<RaceResult> fetchRaceResults(Integer sessionKey) {
        try {
            String targetsKey = (sessionKey != null) ? String.valueOf(sessionKey) : "latest";

            delayBetweenRequests();
            String url = openF1BaseUrl + "/sessions?session_key=" + targetsKey;
            OpenF1SessionDto[] sessions = get(url, OpenF1SessionDto[].class);

            if (sessions == null || sessions.length == 0)
                return List.of();

            OpenF1SessionDto activeSession = Arrays.stream(sessions)
                    .filter(s -> s.getDate_start() != null)
                    .max(Comparator.comparing(session -> session.getDate_start()))
                    .orElse(sessions[0]);

            Integer activeKey = activeSession.getSession_key();

            boolean strategySession = isStrategySession(activeSession.getSession_name());

            // 1. Fetch Classifications (always)
            delayBetweenRequests();
            OpenF1SessionResultDto[] res = get(
                    openF1BaseUrl + "/session_result?session_key=" + activeKey,
                    OpenF1SessionResultDto[].class);

            if (res == null || res.length == 0)
                return List.of();

            List<DriverResult> driverResults = Arrays.stream(res)
                    .filter(Objects::nonNull)
                    .map(this::mapDriverResult)
                    .filter(Objects::nonNull)
                    .sorted(Comparator.comparing((DriverResult result) -> result.getPosition(),
                            Comparator.nullsLast((left, right) -> left.compareTo(right))))
                    .collect(Collectors.toList());

            // 2. Strategy data is only needed for the Grand Prix or Sprint race.
            List<PitStop> pitStopsList = new ArrayList<>();
            if (strategySession) {
                try {
                    delayBetweenRequests();
                    String pitUrl = openF1BaseUrl + "/pit?session_key=" + activeKey;
                    PitStop[] fetchedPits = get(pitUrl, PitStop[].class);
                    if (fetchedPits != null) {
                        pitStopsList = Arrays.asList(fetchedPits);
                    }
                } catch (Exception e) {
                    log.warn("Pit stops data empty or unavailable for session key: {}", activeKey);
                }
            }

            // 3. Fetch stints only for the Grand Prix or Sprint race.
            List<Stint> stintsList = new ArrayList<>();
            if (strategySession) {
                try {
                    delayBetweenRequests();
                    String stintUrl = openF1BaseUrl + "/stints?session_key=" + activeKey;
                    Stint[] fetchedStints = get(stintUrl, Stint[].class);
                    if (fetchedStints != null) {
                        stintsList = Arrays.asList(fetchedStints);
                    }
                } catch (Exception e) {
                    log.warn("Stints data empty or unavailable for session key: {}", activeKey);
                }
            }

            // 4. Fetch Weather (always)
            List<WeatherSnapshot> weatherList = new ArrayList<>();
            try {
                delayBetweenRequests();
                String weatherUrl = openF1BaseUrl + "/weather?session_key=" + activeKey;
                OpenF1WeatherDto[] fetchedWeather = get(weatherUrl, OpenF1WeatherDto[].class);
                if (fetchedWeather != null) {
                    weatherList = Arrays.stream(fetchedWeather)
                            .map(w -> new WeatherSnapshot(
                                    w.getDate(),
                                    w.getAir_temperature(),
                                    w.getTrack_temperature(),
                                    w.getHumidity(),
                                    w.getPressure(),
                                    w.getRainfall(),
                                    w.getWind_direction(),
                                    w.getWind_speed()))
                            .toList();
                }
            } catch (Exception e) {
                log.warn("Weather data unavailable for session key: {}", activeKey);
            }

            // 5. Fetch Race Control (always)
            List<RaceControlEvent> raceControlList = new ArrayList<>();
            try {
                delayBetweenRequests();
                String raceControlUrl = openF1BaseUrl + "/race_control?session_key=" + activeKey;
                OpenF1RaceControlDto[] fetchedEvents = get(raceControlUrl,
                        OpenF1RaceControlDto[].class);
                if (fetchedEvents != null) {
                    raceControlList = Arrays.stream(fetchedEvents)
                            .map(e -> new RaceControlEvent(
                                    e.getCategory(),
                                    e.getDate(),
                                    e.getDriver_number(),
                                    e.getFlag(),
                                    e.getLap_number(),
                                    e.getMessage(),
                                    e.getQualifying_phase(),
                                    e.getScope(),
                                    e.getSector()))
                            .toList();
                }
            } catch (Exception e) {
                log.warn("Race control data unavailable for session key: {}", activeKey);
            }

            List<StartingGridEntry> startingGridList = new ArrayList<>();
            boolean isQualifying = activeSession.getSession_name() != null &&
                    activeSession.getSession_name().toLowerCase().contains("qualifying");
            if (isQualifying) {
                try {
                    delayBetweenRequests();
                    OpenF1StartingGridDto[] fetchedGrid = get(
                            openF1BaseUrl + "/starting_grid?session_key=" + activeKey,
                            OpenF1StartingGridDto[].class);
                    if (fetchedGrid != null) {
                        startingGridList = Arrays.stream(fetchedGrid)
                                .filter(Objects::nonNull)
                                .map(g -> new StartingGridEntry(g.getPosition(), g.getDriver_number(),
                                        g.getLap_duration()))
                                .sorted(Comparator.comparing((StartingGridEntry entry) -> entry.getPosition(),
                                        Comparator.nullsLast((left, right) -> left.compareTo(right))))
                                .toList();
                    }
                } catch (Exception e) {
                    log.warn("Starting grid unavailable for session key: {}", activeKey);
                }
            }

            // 6. Construct entity
            RaceResult result = new RaceResult(
                    activeSession.getMeeting_key(),
                    activeKey,
                    activeSession.getCountry_name(),
                    activeSession.getSession_name(),
                    driverResults,
                    pitStopsList,
                    stintsList,
                    weatherList,
                    raceControlList);

            result.setStartingGrid(startingGridList);
            return List.of(result);

        } catch (Exception e) {
            log.error("Failed to fetch live race results for sessionKey: {}. Falling back to DB cache.", sessionKey, e);

            if (sessionKey != null) {
                return raceResultRepository.findById(sessionKey)
                        .map(List::of)
                        .orElse(List.of());
            }
            return List.of();
        }
    }

    @Transactional
    public List<RaceResult> fetchWeekendSessionResults(int meetingKey) {
        try {
            String sessionsUrl = openF1BaseUrl + "/sessions?meeting_key=" + meetingKey;

            delayBetweenRequests();
            OpenF1SessionDto[] weekendSessions = get(sessionsUrl, OpenF1SessionDto[].class);

            if (weekendSessions == null || weekendSessions.length == 0)
                return List.of();

            List<RaceResult> allWeekendResults = new ArrayList<>();
            Instant now = Instant.now();

            List<OpenF1SessionDto> completedSessions = Arrays.stream(weekendSessions)
                    .filter(Objects::nonNull)
                    .filter(s -> s.getSession_key() != null)
                    .filter(s -> !Boolean.TRUE.equals(s.getIs_cancelled()))
                    .filter(s -> {
                        if (s.getDate_end() == null) {
                            return false;
                        }
                        try {
                            return OffsetDateTime.parse(s.getDate_end()).toInstant().isBefore(now);
                        } catch (Exception dateEx) {
                            log.warn("Skipping session {} because date_end could not be parsed: {}",
                                    s.getSession_key(), s.getDate_end());
                            return false;
                        }
                    })
                    .sorted(Comparator.comparing((OpenF1SessionDto session) -> session.getDate_start(),
                            Comparator.nullsLast(Comparator.naturalOrder())))
                    .toList();

            for (OpenF1SessionDto session : completedSessions) {
                log.info("Fetching classification results for completed session: {} (Key: {})",
                        session.getSession_name(), session.getSession_key());

                long start = System.currentTimeMillis();
                List<RaceResult> sessionResult = fetchRaceResults(session.getSession_key());
                log.info("Session {} (Key: {}) fetch took {}ms",
                        session.getSession_name(), session.getSession_key(),
                        System.currentTimeMillis() - start);

                if (!sessionResult.isEmpty()) {
                    allWeekendResults.addAll(sessionResult);
                }
            }

            // Deduplicate by session_key before returning
            return allWeekendResults.stream()
                    .filter(Objects::nonNull)
                    .filter(result -> result.getSessionKey() != null)
                    .collect(Collectors.toMap(
                            result -> result.getSessionKey(),
                            r -> r,
                            (existing, replacement) -> existing))
                    .values()
                    .stream()
                    .toList();

        } catch (Exception e) {
            log.error("Failed to compile weekend session results for meeting key: {}", meetingKey, e);
            return List.of();
        }
    }

    @Transactional
    public List<RaceResult> getCachedWeekendResults(Integer meetingKey) {
        return getCachedWeekendResults(meetingKey, false);
    }

    @Transactional
    public List<RaceResult> getCachedWeekendResults(Integer meetingKey, boolean forceRefresh) {
        if (meetingKey == null) {
            meetingKey = resolveLatestMeetingKey();
        }
        if (meetingKey == null) {
            return List.of();
        }

        // 1. Get current database state
        List<RaceResult> localRecords = raceResultRepository.findByMeetingKey(meetingKey);

        // 2. Fetch fresh session payloads from live endpoint
        List<RaceResult> liveResults = fetchWeekendSessionResults(meetingKey);

        // Safety fallback
        if (liveResults.isEmpty()) {
            log.warn("Live weekend results returned empty payload for meeting {}. Preserving local cache.", meetingKey);
            return localRecords;
        }

        log.info("Refreshing {} session records for meeting {} (forceRefresh={}).", liveResults.size(), meetingKey,
                forceRefresh);
        List<RaceResult> mergedResults = liveResults.stream()
                .filter(Objects::nonNull)
                .filter(live -> live.getSessionKey() != null)
                .map(live -> raceResultRepository.findById(live.getSessionKey())
                        .map(local -> mergeSessionResult(local, live))
                        .orElse(live))
                .toList();

        raceResultRepository.saveAllAndFlush(mergedResults);
        return raceResultRepository.findByMeetingKey(meetingKey);
    }

    private RaceResult mergeSessionResult(RaceResult local, RaceResult fresh) {
        if (fresh.getMeetingKey() == null) fresh.setMeetingKey(local.getMeetingKey());
        if (fresh.getCountry() == null) fresh.setCountry(local.getCountry());
        if (fresh.getSessionName() == null) fresh.setSessionName(local.getSessionName());
        if (!hasUsefulFreshClassification(fresh.getClassification())) {
            fresh.setClassification(local.getClassification());
        }
        if (!isStrategySession(fresh.getSessionName())) {
            fresh.setPitStops(new ArrayList<>());
            fresh.setStints(new ArrayList<>());
        } else {
            if (fresh.getPitStops() == null || fresh.getPitStops().isEmpty()) fresh.setPitStops(local.getPitStops());
            if (fresh.getStints() == null || fresh.getStints().isEmpty()) fresh.setStints(local.getStints());
        }
        if (fresh.getWeather() == null || fresh.getWeather().isEmpty()) fresh.setWeather(local.getWeather());
        if (fresh.getRaceControl() == null || fresh.getRaceControl().isEmpty()) fresh.setRaceControl(local.getRaceControl());
        if (fresh.getStartingGrid() == null || fresh.getStartingGrid().isEmpty()) fresh.setStartingGrid(local.getStartingGrid());
        return fresh;
    }

    private boolean hasUsefulFreshClassification(List<DriverResult> classification) {
        return classification != null && !classification.isEmpty() && classification.stream()
                .anyMatch(result -> result != null && (result.getPosition() != null || result.isDnf()
                        || result.isDns() || result.isDsq()
                        || (result.getFormattedDuration() != null && !"—".equals(result.getFormattedDuration()))));
    }

    @Transactional
    public List<Lap> fetchSessionLapTelemetry(int sessionKey) {
        try {
            String url = openF1BaseUrl + "/laps?session_key=" + sessionKey;
            log.info("Ingesting session telemetry payload from OpenF1: {}", url);

            delayBetweenRequests();
            OpenF1LapDto[] rawLaps = get(url, OpenF1LapDto[].class);

            if (rawLaps == null || rawLaps.length == 0) {
                log.warn("Payload empty for session key: {}", sessionKey);
                return List.of();
            }

            List<Lap> mappedLaps = Arrays.stream(rawLaps)
                    .filter(Objects::nonNull)
                    .map(dto -> new Lap(
                            dto.getSession_key(),
                            dto.getDriver_number(),
                            dto.getLap_number(),
                            dto.getMeeting_key(),
                            dto.getDate_start() != null ? OffsetDateTime.parse(dto.getDate_start()) : null,
                            dto.getDuration_sector_1(),
                            dto.getDuration_sector_2(),
                            dto.getDuration_sector_3(),
                            dto.getLap_duration(),
                            dto.getI1_speed(),
                            dto.getI2_speed(),
                            dto.getSt_speed(),
                            dto.getIs_pit_out_lap() != null && dto.getIs_pit_out_lap(),
                            dto.getSegments_sector_1(),
                            dto.getSegments_sector_2(),
                            dto.getSegments_sector_3()))
                    .toList();

            Map<LapId, Lap> cachedById = lapRepository.findByIdSessionKey(sessionKey).stream()
                    .filter(lap -> lap.getId() != null)
                    .collect(Collectors.toMap(lap -> lap.getId(), lap -> lap, (a, b) -> a));
            List<Lap> mergedLaps = mappedLaps.stream()
                    .map(fresh -> mergeLap(cachedById.get(fresh.getId()), fresh))
                    .toList();

            log.info("Refreshing {} lap entries for session {}", mergedLaps.size(), sessionKey);
            return lapRepository.saveAll(mergedLaps);

        } catch (RestClientException e) {
            log.error("Failed to execute sync for session database rows: {}", sessionKey, e);
            return List.of();
        }
    }

    public List<Lap> getCachedSessionLaps(int sessionKey) {
        List<Lap> localRecords = lapRepository.findByIdSessionKey(sessionKey);

        if (!localRecords.isEmpty()) {
            OffsetDateTime refreshCutoff = OffsetDateTime.now().minus(lapRefreshWindowHours, ChronoUnit.HOURS);
            boolean mayStillGainData = localRecords.stream()
                    .anyMatch(lap -> lap.getDateStart() == null || !lap.getDateStart().isBefore(refreshCutoff));
            if (!mayStillGainData) {
                log.info("Cache hit: {} historical laps loaded for session {}", localRecords.size(), sessionKey);
                return localRecords;
            }

            log.info("Refreshing recent cached laps for session {}", sessionKey);
            List<Lap> refreshed = fetchSessionLapTelemetry(sessionKey);
            return refreshed.isEmpty() ? localRecords : refreshed;
        }

        log.info("Cache miss: Syncing lap data from OpenF1 for session {}", sessionKey);
        return fetchSessionLapTelemetry(sessionKey);
    }

    private Lap mergeLap(Lap cached, Lap fresh) {
        if (cached == null) {
            return fresh;
        }
        if (fresh.getMeetingKey() == null || fresh.getMeetingKey() == 0) fresh.setMeetingKey(cached.getMeetingKey());
        if (fresh.getDateStart() == null) fresh.setDateStart(cached.getDateStart());
        if (fresh.getDurationSector1() == null) fresh.setDurationSector1(cached.getDurationSector1());
        if (fresh.getDurationSector2() == null) fresh.setDurationSector2(cached.getDurationSector2());
        if (fresh.getDurationSector3() == null) fresh.setDurationSector3(cached.getDurationSector3());
        if (fresh.getLapDuration() == null) fresh.setLapDuration(cached.getLapDuration());
        if (fresh.getI1Speed() == null) fresh.setI1Speed(cached.getI1Speed());
        if (fresh.getI2Speed() == null) fresh.setI2Speed(cached.getI2Speed());
        if (fresh.getStSpeed() == null) fresh.setStSpeed(cached.getStSpeed());
        fresh.setPitOutLap(fresh.isPitOutLap() || cached.isPitOutLap());
        if (fresh.getSegmentsSector1() == null || fresh.getSegmentsSector1().isEmpty()) {
            fresh.setSegmentsSector1(cached.getSegmentsSector1());
        }
        if (fresh.getSegmentsSector2() == null || fresh.getSegmentsSector2().isEmpty()) {
            fresh.setSegmentsSector2(cached.getSegmentsSector2());
        }
        if (fresh.getSegmentsSector3() == null || fresh.getSegmentsSector3().isEmpty()) {
            fresh.setSegmentsSector3(cached.getSegmentsSector3());
        }
        return fresh;
    }

    private Integer parsePosition(Object raw) {
        if (raw instanceof Number n)
            return n.intValue();
        if (raw instanceof String s) {
            try {
                return Integer.parseInt(s.trim());
            } catch (NumberFormatException e) {
                return null;
            }
        }
        return null;
    }

    private DriverResult mapDriverResult(OpenF1SessionResultDto dto) {
        if (dto == null)
            return null;

        // 1. Extract and format the raw value into a displayable string safely
        String latestGap = "0.0";
        Object rawGap = dto.getGap_to_leader();

        String formattedDuration = "—";
        Object rawDuration = dto.getDuration();

        if (rawGap != null) {
            if (rawGap instanceof List<?>) {
                List<?> gapList = (List<?>) rawGap;
                if (!gapList.isEmpty()) {
                    Object lastElement = gapList.get(gapList.size() - 1);
                    latestGap = lastElement != null ? lastElement.toString() : "0.0";
                }
            } else {
                latestGap = rawGap.toString();
            }
        }

        if (rawDuration instanceof List<?> list && !list.isEmpty()) {
            // Qualifying: array of [Q1, Q2, Q3] — take the last non-null
            formattedDuration = list.stream()
                    .filter(Objects::nonNull)
                    .reduce((a, b) -> b)
                    .map(value -> value.toString())
                    .orElse("—");
        } else if (rawDuration != null) {
            formattedDuration = rawDuration.toString();
        }

        // 2. Format numerical gaps slightly to make them look uniform (e.g., adding '+'
        // prefix)
        if (latestGap.matches("^\\d+\\.\\d+$")) {
            double numericGap = Double.parseDouble(latestGap);
            if (numericGap > 0) {
                latestGap = "+" + latestGap;
            }
        }

        boolean isDnf = (dto.getDnf() != null && dto.getDnf());
        boolean isDns = (dto.getDns() != null && dto.getDns());
        boolean isDsq = (dto.getDsq() != null && dto.getDsq());

        return new DriverResult(
                parsePosition(dto.getPosition()),
                dto.getDriver_number(),
                latestGap,
                formattedDuration,
                isDnf,
                isDns,
                isDsq);
    }

    private Integer resolveLatestMeetingKey() {
        try {
            String url = openF1BaseUrl + "/sessions?meeting_key=latest";
            delayBetweenRequests();
            OpenF1SessionDto[] sessions = get(url, OpenF1SessionDto[].class);

            if (sessions == null || sessions.length == 0)
                return null;

            return sessions[0].getMeeting_key();
        } catch (Exception e) {
            log.error("Error resolving latest meeting key", e);
            return null;
        }
    }

    private List<DriverStanding> mapWithoutEnrichment(OpenF1ChampionshipDto[] standings) {
        return Arrays.stream(standings)
                .map(s -> new DriverStanding(
                        s.getPositionCurrent(),
                        s.getPositionStart() != null ? s.getPositionStart() : s.getPositionCurrent(),
                        s.getPositionsGained(),
                        "Driver " + s.getDriverNumber(),
                        "Unknown",
                        s.getPointsCurrent(),
                        s.getPointsStart() != null ? s.getPointsStart() : s.getPointsCurrent(),
                        s.getPointsEarned(),
                        s.getDriverNumber(),
                        "#999999",
                        null))
                .toList();
    }
}
