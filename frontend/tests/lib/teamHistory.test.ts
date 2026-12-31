import { expect, it, vi } from 'vitest';
import { buildConstructorProfile } from '@/lib/constructorProfile';
import { buildConstructorComparison } from '@/lib/constructorComparison';
import { buildDriverProfile } from '@/lib/driverProfile';
import { buildTeammateBattles } from '@/lib/teammates';
import { buildQualiPace } from '@/lib/qualiPace';
import { mapSessionRoster } from '@/lib/sessionChampionship';
import { loadSessionRosters } from '@/lib/sessionRosters';
import type { RaceWeekend } from '@/types/race';
import type { SupabaseRaceResultRow } from '@/types/results';
import type { Team, DriverStanding } from '@/types/standing';
import rosters from '../fixtures/rosters.json';
import results from '../fixtures/classifications.json';
import pits from '../fixtures/chinaPits.json';

// OpenF1 China 2025 sprint, qualifying, race and Japan race. Only the four
// affected drivers are included. Japan's lineup represents the later standings.
const weekends = [1255, 1256].map((meetingKey, index) => ({
    meetingKey, sessions: [{ dateStart: ['2025-03-23', '2025-04-06'][index] }],
})) as RaceWeekend[];
const rows: SupabaseRaceResultRow[] = [9993, 9994, 9998, 10006].map(key => ({
    session_key: key, meeting_key: key === 10006 ? 1256 : 1255,
    country: key === 10006 ? 'Japan' : 'China',
    session_name: key === 9993 ? 'Sprint' : key === 9994 ? 'Qualifying' : 'Race',
    roster: mapSessionRoster(key, rosters),
    pit_stops_json: key === 9998 ? pits : [],
    classification_json: results.filter(r => r.session_key === key).map(r => ({
        ...r, driverNumber: r.driver_number, gapToLeader: '',
        formattedDuration: Array.isArray(r.duration) ? r.duration.filter(t => t != null).map(String) : null,
    })),
}));
const drivers = rosters.filter(d => d.session_key === 10006).map(d => ({
    driverNumber: d.driver_number, driverName: d.full_name, teamName: d.team_name,
    teamColor: d.team_colour, points: 0,
})) as DriverStanding[];
const rb = { teamName: 'Racing Bulls' } as Team;
const redBull = { teamName: 'Red Bull Racing' } as Team;
const two = drivers.filter(d => [22, 30].includes(d.driverNumber));

it('credits the sprint to the original constructor and never guesses an unresolved team', () => {
    const isolated = rows.map(r => ({
        ...r,
        classification_json: Array.isArray(r.classification_json)
            ? r.classification_json.filter(d => [22, 30].includes(d.driverNumber)) : [],
    }));
    const profile = (team: Team, data: SupabaseRaceResultRow[] = isolated) => buildConstructorProfile(team, two, data, weekends);
    expect(profile(rb).seasonResults[0].teamPoints).toBe(3);
    expect(profile(redBull).seasonResults[0].teamPoints).toBe(0);
    expect(profile(rb).driverContributions.find(d => d.driverNumber === 22)?.totalPoints).toBe(3);
    expect(profile(rb).pitStops.totalStops).toBe(3);
    expect(profile(redBull).pitStops.totalStops).toBe(2);
    expect(profile(rb, rows.map(r => ({ ...r, roster: undefined }))).seasonResults).toEqual([]);
});

it('uses the actual qualifying, race and pit rosters for team comparisons and teammates', () => {
    const comparison = buildConstructorComparison(rb, redBull, drivers, rows, weekends);
    expect(comparison.rounds[0].aPit).toBe(22.583);
    expect(comparison.rounds[0].aQualiGap).toBeCloseTo((91.079 + 91.638) / 2 - 90.817);
    expect(buildQualiPace(rows, drivers, [1255]).find(t => t.teamName === rb.teamName)?.avgGapPct)
        .toBeCloseTo(((91.079 + 91.638) / 2 - 90.817) / 90.817 * 100);
    const pairs = buildTeammateBattles(rows, drivers);
    expect(pairs.filter(p => p.a.driverNumber === 22 || p.b.driverNumber === 22)).toHaveLength(2);
    const driver = drivers.find(d => d.driverNumber === 22)!;
    const profile = buildDriverProfile(22, driver, drivers, rows, weekends);
    expect(profile.teammateH2H.map(p => [p.teammateDriverNumber, p.roundsCompared]).sort())
        .toEqual([[1, 1], [6, 1]]);
});

it('matches both session and meeting in the OpenF1 range response', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(rosters)));
    try {
        const history = await loadSessionRosters([...rows, { session_key: 9988, meeting_key: 1256 }]);
        expect(history[9993][22].team).toBe(rb.teamName);
        expect(history[10006][22].team).toBe(redBull.teamName);
        expect((await loadSessionRosters([{ session_key: 9993, meeting_key: 1256 }]))[9993]).toEqual({});
    } finally {
        vi.unstubAllGlobals();
    }
});
