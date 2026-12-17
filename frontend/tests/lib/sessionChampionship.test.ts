import { describe, expect, it } from 'vitest';
import { mapSessionChampionship, mapSessionRoster } from '@/lib/sessionChampionship';

describe('session championship', () => {
    const row = { meeting_key: 120, session_key: 321, position_current: 1, position_start: 2, points_current: 21.5, points_start: 13.5 };
    const otherSession = { ...row, session_key: 654, points_current: 500 };
    const roster = [
        { session_key: 654, driver_number: 1, full_name: 'Other Season', team_name: 'Other Team' },
        { session_key: 321, driver_number: 1, full_name: 'Same Season', team_name: 'Team', team_colour: '#FE1234' },
    ];

    it('uses only the explicitly requested meeting and session for totals and roster', () => {
        const previous = { ...otherSession, driver_number: 1 };
        const result = mapSessionChampionship(120, 321,
            [previous, { ...row, driver_number: 1 }, { ...row, meeting_key: 2, driver_number: 7 }],
            [{ ...otherSession, team_name: 'Other Team' }, { ...row, team_name: 'Team' }],
            roster,
        );
        expect(result.drivers).toHaveLength(1);
        expect(result.drivers[0]).toMatchObject({
            driverName: 'Same Season', position: 1, points: 21.5, pointsEarned: 8, positionsGained: 1, teamColor: 'FE1234',
        });
        expect(result.teams).toHaveLength(1);
        expect(result.teams[0]).toMatchObject({ teamName: 'Team', points: 21.5, teamColor: 'FE1234' });
        expect(result.lookup[1].name).toBe('Same Season');
    });

    it('does not fall back to another session when the requested session has no data', () => {
        const result = mapSessionChampionship(120, 999, [{ ...row, driver_number: 1 }], [{ ...row, team_name: 'Team' }], roster);
        expect(result).toEqual({ drivers: [], teams: [], lookup: {} });
        expect(mapSessionRoster(999, roster)).toEqual({});
    });
});
