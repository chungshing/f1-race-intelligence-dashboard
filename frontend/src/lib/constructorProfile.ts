import { raceLabels } from '@/utils/seasonCells';
import { sessionTeam } from './sessionChampionship';
import { TeamPitSummary, buildTeamPitSummary } from '@/lib/pitStops';
import {
    getChronologicalMeetingOrder,
    groupByMeeting,
    isSprintSession,
    pointsFor,
} from '@/lib/racePoints';
import { RaceWeekend } from '@/types/race';
import { DriverResult, SupabaseRaceResultRow } from '@/types/results';
import { DriverStanding, Team } from '@/types/standing';
import { parseJsonField } from '@/utils/form';

export interface DriverContribution {
    driverNumber: number;
    driverName: string;
    position: number | null;
    dnf: boolean;
    dns: boolean;
    dsq: boolean;
    sprintPosition: number | null;
    racePoints: number;
    sprintPoints: number;
    points: number;
    cumulativePoints: number;
}

export interface ConstructorRoundResult {
    round: number;
    meetingKey: number;
    country: string;
    circuit: string;
    teamPoints: number;
    cumulativePoints: number;
    driverBreakdown: DriverContribution[];
}

export interface ConstructorStats {
    wins: number;
    podiums: number;
    dnfCount: number;
    bestFinish: number | null;
}

export interface DriverPointsContribution {
    driverNumber: number;
    driverName: string;
    totalPoints: number;
}

export interface ConstructorProfile {
    teamName: string;
    teamColor: string;
    currentPosition: number;
    currentPoints: number;
    drivers: DriverStanding[];
    seasonResults: ConstructorRoundResult[];
    stats: ConstructorStats;
    driverContributions: DriverPointsContribution[];
    pitStops: TeamPitSummary;
}

function buildSeasonResults(
    teamName: string,
    byMeeting: Map<number, SupabaseRaceResultRow[]>,
    meetingOrder: number[],
    circuitByMeeting: Map<number, string>
): ConstructorRoundResult[] {
    const results: ConstructorRoundResult[] = [];
    const cumulativeByDriver = new Map<number, number>();
    let round = 0;
    let cumulative = 0;

    for (const meetingKey of meetingOrder) {
        const sessions = byMeeting.get(meetingKey);
        if (!sessions) continue;

        const raceSession = sessions.find((r) => r.session_name === 'Race');
        if (!raceSession) continue;

        const raceClassification = parseJsonField<DriverResult>(raceSession.classification_json)
            .filter(d => sessionTeam(raceSession, d.driverNumber) === teamName);

        const sprintSession = sessions.find((r) => isSprintSession(r.session_name));
        const sprintClassification = sprintSession
            ? parseJsonField<DriverResult>(sprintSession.classification_json)
                .filter(d => sessionTeam(sprintSession, d.driverNumber) === teamName)
            : [];

        const breakdown: DriverContribution[] = [];
        let teamPoints = 0;

        const entrants = new Set([...raceClassification, ...sprintClassification].map(d => d.driverNumber));
        for (const driverNumber of entrants) {
            const raceEntry = raceClassification.find(
                (c) => c.driverNumber === driverNumber
            );
            const racePoints = raceEntry ? pointsFor(raceEntry, false) : 0;

            const sprintEntry = sprintClassification.find(
                (c) => c.driverNumber === driverNumber
            );
            if (!raceEntry && !sprintEntry) continue;
            const sprintPosition = sprintEntry ? sprintEntry.position : null;
            const sprintPoints = sprintEntry ? pointsFor(sprintEntry, true) : 0;

            const driver = (raceEntry ? raceSession : sprintSession)?.roster?.[driverNumber];
            if (!driver) continue;
            const driverPoints = racePoints + sprintPoints;
            const driverCumulative =
                (cumulativeByDriver.get(driverNumber) ?? 0) + driverPoints;
            cumulativeByDriver.set(driverNumber, driverCumulative);

            teamPoints += driverPoints;
            breakdown.push({
                driverNumber,
                driverName: driver.name,
                position: raceEntry?.position ?? null,
                dnf: raceEntry?.dnf ?? false,
                dns: raceEntry?.dns ?? false,
                dsq: raceEntry?.dsq ?? false,
                sprintPosition,
                racePoints,
                sprintPoints,
                points: driverPoints,
                cumulativePoints: driverCumulative,
            });
        }

        if (breakdown.length === 0) continue;

        round++;
        cumulative += teamPoints;

        results.push({
            round,
            meetingKey,
            country: raceSession.country,
            circuit: circuitByMeeting.get(meetingKey) ?? '',
            teamPoints,
            cumulativePoints: cumulative,
            driverBreakdown: breakdown,
        });
    }

    return results;
}

function buildConstructorStats(seasonResults: ConstructorRoundResult[]): ConstructorStats {
    let wins = 0;
    let podiums = 0;
    let dnfCount = 0;
    let bestFinish: number | null = null;

    for (const round of seasonResults) {
        for (const d of round.driverBreakdown) {
            if (d.dnf || d.dns || d.dsq) {
                dnfCount++;
                continue;
            }
            if (d.position === 1) wins++;
            if (d.position !== null && d.position <= 3) podiums++;
            if (d.position !== null && (bestFinish === null || d.position < bestFinish)) {
                bestFinish = d.position;
            }
        }
    }

    return { wins, podiums, dnfCount, bestFinish };
}

function buildDriverContributions(results: ConstructorRoundResult[]): DriverPointsContribution[] {
    const contributions = new Map<number, DriverPointsContribution>();
    for (const round of results) {
        for (const entry of round.driverBreakdown) {
            const { driverNumber, driverName } = entry;
            const totalPoints = (contributions.get(driverNumber)?.totalPoints ?? 0) + entry.points;
            contributions.set(driverNumber, { driverNumber, driverName, totalPoints });
        }
    }
    return [...contributions.values()];
}

export function buildConstructorProfile(
    team: Team,
    allDrivers: DriverStanding[],
    raceRows: SupabaseRaceResultRow[],
    weekends: RaceWeekend[]
): ConstructorProfile {
    const teamDrivers = allDrivers.filter(d => raceRows.some(row =>
        (row.session_name === 'Race' || isSprintSession(row.session_name)) &&
        sessionTeam(row, d.driverNumber) === team.teamName));
    const byMeeting = groupByMeeting(raceRows);
    const meetingOrder = getChronologicalMeetingOrder(weekends);
    const circuitByMeeting = new Map<number, string>(
        weekends.map((w): [number, string] => [w.meetingKey, w.circuit])
    );
    const seasonResults = buildSeasonResults(
        team.teamName,
        byMeeting,
        meetingOrder,
        circuitByMeeting
    );

    return {
        teamName: team.teamName,
        teamColor: team.teamColor,
        currentPosition: team.position,
        currentPoints: team.points,
        drivers: teamDrivers,
        seasonResults,
        stats: buildConstructorStats(seasonResults),
        driverContributions: buildDriverContributions(seasonResults),
        pitStops: buildTeamPitSummary(team.teamName, allDrivers, raceRows, meetingOrder, raceLabels(weekends)),
    };
}
