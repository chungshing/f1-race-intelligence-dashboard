package com.f1dashboard.backend.service;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.f1dashboard.backend.model.DriverStanding;
import com.f1dashboard.backend.model.RaceResult;
import com.f1dashboard.backend.model.TeamStanding;
import com.f1dashboard.backend.repository.DriverStandingRepository;
import com.f1dashboard.backend.repository.LapRepository;
import com.f1dashboard.backend.repository.RaceResultRepository;
import com.f1dashboard.backend.repository.TeamStandingRepository;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class F1DataWriter {

    private final DriverStandingRepository driverRepo;
    private final TeamStandingRepository teamRepo;
    private final RaceResultRepository raceResultRepo;
    private final LapRepository lapRepo;

    @Value("${lap.retention.sessions:5}")
    private int lapRetentionSessionCount;

    public F1DataWriter(DriverStandingRepository driverRepo,
            TeamStandingRepository teamRepo,
            RaceResultRepository raceResultRepo,
            LapRepository lapRepo) {
        this.driverRepo = driverRepo;
        this.teamRepo = teamRepo;
        this.raceResultRepo = raceResultRepo;
        this.lapRepo = lapRepo;
    }

    @Transactional
    public void writeDriverStandings(List<DriverStanding> drivers) {
        driverRepo.saveAll(drivers);
        List<Integer> currentNumbers = drivers.stream()
                .map(driver -> driver.getDriverNumber())
                .toList();
        driverRepo.deleteAllByDriverNumberNotIn(currentNumbers);
    }

    @Transactional
    public void writeTeamStandings(List<TeamStanding> teams) {
        teamRepo.saveAll(teams);
        List<String> currentNames = teams.stream()
                .map(team -> team.getTeamName())
                .toList();
        teamRepo.deleteAllByTeamNameNotIn(currentNames);
    }

    @Transactional
    public void evictStaleLaps(List<Integer> currentSessionKeys) {
        List<Integer> activeKeys = currentSessionKeys == null ? List.of() : currentSessionKeys;
        Map<Integer, RaceResult> resultsBySession = raceResultRepo.findAll().stream()
                .filter(r -> r.getSessionKey() != null)
                .collect(Collectors.toMap(
                        result -> result.getSessionKey(),
                        result -> result,
                        (a, b) -> a));

        List<Map.Entry<Integer, OffsetDateTime>> retainedRaceSessions = lapRepo.findSessionKeysWithEarliestDate().stream()
                .filter(row -> row[0] != null && row[1] != null)
                .map(row -> Map.entry((Integer) row[0], (OffsetDateTime) row[1]))
                .filter(entry -> !activeKeys.contains(entry.getKey()))
                .filter(entry -> {
                    var result = resultsBySession.get(entry.getKey());
                    return result != null && isRaceSession(result.getSessionName());
                })
                .sorted(Map.Entry.<Integer, OffsetDateTime>comparingByValue().reversed())
                .limit(lapRetentionSessionCount)
                .toList();

        Set<Integer> historicalMeetingKeys = retainedRaceSessions.stream()
                .map(entry -> resultsBySession.get(entry.getKey()).getMeetingKey())
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toSet());
        Set<Integer> retainedHistoricalSessions = new HashSet<>(resultsBySession.values().stream()
                .filter(result -> result.getMeetingKey() != null && historicalMeetingKeys.contains(result.getMeetingKey()))
                .filter(result -> isRaceSession(result.getSessionName()) || isQualifyingSession(result.getSessionName()))
                .map(result -> result.getSessionKey())
                .collect(Collectors.toSet()));
        retainedRaceSessions.stream()
                .map(entry -> entry.getKey())
                .forEach(retainedHistoricalSessions::add);

        Set<Integer> retainedKeys = new HashSet<>(activeKeys);
        retainedKeys.addAll(retainedHistoricalSessions);

        log.info("Evicting stale telemetry. Retaining current weekend plus {} historical race/sprint sessions.",
                retainedRaceSessions.size());
        if (!retainedKeys.isEmpty()) {
            lapRepo.deleteBySessionKeyNotIn(new ArrayList<>(retainedKeys));
        } else {
            log.warn("Skipping lap eviction because no sessions qualified for retention.");
        }
    }

    private boolean isRaceSession(String sessionName) {
        return sessionName != null && ("Race".equalsIgnoreCase(sessionName)
                || "Sprint".equalsIgnoreCase(sessionName)
                || "Sprint Race".equalsIgnoreCase(sessionName));
    }

    private boolean isQualifyingSession(String sessionName) {
        return sessionName != null && ("Qualifying".equalsIgnoreCase(sessionName)
                || "Sprint Qualifying".equalsIgnoreCase(sessionName));
    }
}
