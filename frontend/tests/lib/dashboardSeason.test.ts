import { describe, expect, it } from 'vitest';
import { getDashboardSeason } from '@/lib/dashboardSeason';
import { buildResultsMatrix } from '@/lib/resultsMatrix';
import { buildPoleStats } from '@/lib/poles';
import { buildPlacesGained } from '@/lib/placesGained';
import { buildPointsProgression } from '@/lib/pointsProgression';
import { buildRecentForm } from '@/utils/form';
import type { RaceWeekend } from '@/types/race';
import type { SupabaseRaceResultRow } from '@/types/results';
import type { DriverStanding } from '@/types/standing';

function race(year: number, meetingKey: number): RaceWeekend {
    return {
        meetingKey, year, country: `Country ${year}`, circuit: 'Circuit',
        circuitImage: '', countryFlag: '', circuitType: 'Permanent',
        sessions: [
            { sessionName: 'Qualifying', sessionType: 'Qualifying', dateStart: `${year}-03-07T12:00:00Z`, dateEnd: `${year}-03-07T13:00:00Z` },
            { sessionName: 'Sprint', sessionType: 'Race', dateStart: `${year}-03-07T15:00:00Z`, dateEnd: `${year}-03-07T16:00:00Z` },
            { sessionName: 'Race', sessionType: 'Race', dateStart: `${year}-03-08T12:00:00Z`, dateEnd: `${year}-03-08T14:00:00Z` },
        ],
    };
}

function result(
    meeting: RaceWeekend, session: string, key: number, position: number, driverNumber = 4
): SupabaseRaceResultRow & { classification_json: import('@/types/results').DriverResult[] } {
    return {
        session_key: key, meeting_key: meeting.meetingKey, country: meeting.country, session_name: session,
        classification_json: [{ position, driverNumber, gapToLeader: '', formattedDuration: null, dnf: false, dns: false, dsq: false }],
    };
}

const race26 = race(2026, 202);
const race27 = race(2027, 101); // Meeting IDs need not encode year or chronology.
const calendar = [race26, race27];
const rows = [
    result(race26, 'Qualifying', 303, 1),
    result(race26, 'Race', 304, 1),
    result(race27, 'Qualifying', 103, 1),
    result(race27, 'Sprint Race', 104, 2),
    { ...result(race27, 'Race', 105, 2), classification_json: [
        ...result(race27, 'Race', 105, 2).classification_json,
        ...result(race27, 'Race', 105, 1, 12).classification_json,
    ] },
];
const drivers: DriverStanding[] = [{
    driverNumber: 4, driverName: 'Test Driver', teamName: 'Team', teamColor: '999999',
    position: 1, positionStart: 1, positionsGained: 0, headshotUrl: null,
    points: 25, pointsStart: 0, pointsEarned: 25,
}];

describe('dashboard season isolation', () => {
    it("doesn't expand 2026 Drivers results or stats when 2027 is added", () => {
        const now = Date.parse('2027-03-09T00:00:00Z');
        const original = getDashboardSeason(2026, [race26], rows.slice(0, 2), now);
        const mixed = getDashboardSeason(2026, calendar, rows, now);
        const stats = (data: typeof mixed) => ({
            matrix: buildResultsMatrix(data.rows, drivers, data.races),
            poles: buildPoleStats(data.rows, drivers),
            gains: buildPlacesGained(data.rows, drivers),
            progression: buildPointsProgression(drivers, data.rows, data.races),
            form: buildRecentForm(data.rows, [4]),
        });
        expect(stats(mixed)).toEqual(stats(original));
        expect(stats(mixed).matrix.rounds.map((round) => round.meetingKey)).toEqual([202]);
        expect(stats(mixed).poles.racesCompared).toBe(1);
        expect(stats(mixed).gains.racesCounted).toBe(1);
    });

    it('shows the 2027 schedule without results or a 2026 championship before 2027 starts', () => {
        const season = getDashboardSeason(2027, calendar, rows.slice(0, 2), Date.parse('2027-01-01'));
        expect(season.races).toEqual([race27]);
        expect(season.rows).toEqual([]);
        expect(season.latestRace).toBeNull();
        expect(season.standingsSession).toBeNull();
    });

    it('uses a completed sprint before the first Grand Prix, never a future result', () => {
        const season = getDashboardSeason(2027, calendar, rows, Date.parse('2027-03-07T16:30:00Z'));
        expect(season.rows.map((row) => row.session_key)).toEqual([103, 104]);
        expect(season.standingsSession?.session_key).toBe(104);
        expect(season.latestRace).toBeNull();
    });

    it('switches results and stats to 2027 once a 2027 Grand Prix is complete', () => {
        const season = getDashboardSeason(2027, calendar, rows, Date.parse('2027-03-09'));
        expect(season.standingsSession?.session_key).toBe(105);
        expect(season.latestRace).toEqual(race27);
        expect(buildResultsMatrix(season.rows, drivers, season.races).rounds.map((r) => r.meetingKey)).toEqual([101]);
        expect(buildPoleStats(season.rows, drivers)).toMatchObject({ racesCompared: 1, poleSitterWon: 0 });
        expect(buildRecentForm(season.rows, [4])[0].results).toEqual([2]);
    });
});

it('uses calendar order when an earlier event has a higher meeting ID', () => {
    const races = [1308, 1298, 1299, 1300, 1301, 1302].map(key => race(2026, key));
    const rows = races.map((r, i) => result(r, 'Race', i, [2, 3, 5, 4, 1, 3][i], 12));
    expect(buildRecentForm(rows.reverse(), [12], 5, races)[0].results).toEqual([3, 5, 4, 1, 3]);
});
