import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/jolpica', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/jolpica')>()),
    jolpica: vi.fn(),
    jolpicaTotal: vi.fn(),
}));

import { jolpica, jolpicaTotal } from '@/lib/jolpica';
import { fetchDecadeChampions, fetchSeasonStandings } from '@/lib/seasons';

const mockJolpica = vi.mocked(jolpica);
const mockTotal = vi.mocked(jolpicaTotal);

const driverList = (
    season: number,
    round: number,
    given: string,
    family: string,
    team: string
) => ({
    season: String(season),
    round: String(round),
    DriverStandings: [
        {
            position: '1',
            points: '400',
            wins: '10',
            Driver: { driverId: family.toLowerCase(), givenName: given, familyName: family },
            Constructors: [{ name: team }],
        },
    ],
});

describe('fetchDecadeChampions', () => {
    beforeEach(() => {
        mockJolpica.mockReset();
        mockTotal.mockReset();
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-06-01T00:00:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const yearOf = (path: string) => Number(path.split('/')[1]);

    it('asks for each season of the decade and returns the champions newest first', async () => {
        mockJolpica.mockImplementation(async (path) => ({
            MRData: {
                StandingsTable: {
                    StandingsLists: [
                        driverList(yearOf(path), 7, 'Test', `Champ${yearOf(path)}`, 'Ferrari'),
                    ],
                },
            },
        }));

        const result = await fetchDecadeChampions(1950);
        if (!result.ok) throw new Error('expected success');

        expect(result.data.map((c) => c.season)).toEqual([
            1959, 1958, 1957, 1956, 1955, 1954, 1953, 1952, 1951, 1950,
        ]);
        expect(result.data[0].driver.name).toBe('Test Champ1959');
        expect(mockJolpica).toHaveBeenCalledTimes(10);
    });

    it('marks the current season as provisional until every round has been raced', async () => {
        mockJolpica.mockImplementation(async (path) => ({
            MRData: {
                StandingsTable: {
                    StandingsLists: [driverList(yearOf(path), 21, 'Kimi', 'Antonelli', 'Mercedes')],
                },
            },
        }));

        mockTotal.mockResolvedValueOnce(24);
        const running = await fetchDecadeChampions(2020);
        if (!running.ok) throw new Error('expected success');
        expect(running.data[0].season).toBe(2026);
        expect(running.data[0].provisional).toBe(true);
        expect(running.data[1].provisional).toBe(false);

        mockTotal.mockResolvedValueOnce(21);
        const finished = await fetchDecadeChampions(2020);
        if (!finished.ok) throw new Error('expected success');
        expect(finished.data[0].provisional).toBe(false);
    });

    it('rejects a decade that is not a multiple of ten or is out of range', async () => {
        expect(await fetchDecadeChampions(1955)).toMatchObject({ ok: false, status: 400 });
        expect(await fetchDecadeChampions(1940)).toMatchObject({ ok: false, status: 400 });
        expect(mockJolpica).not.toHaveBeenCalled();
    });
});

describe('fetchSeasonStandings', () => {
    beforeEach(() => {
        mockJolpica.mockReset();
    });

    it('rejects a year before the championship started without calling Jolpica', async () => {
        expect(await fetchSeasonStandings(1949)).toMatchObject({ ok: false, status: 400 });
        expect(mockJolpica).not.toHaveBeenCalled();
    });

    it('returns an empty constructors list for seasons before 1958', async () => {
        mockJolpica
            .mockResolvedValueOnce({
                MRData: {
                    StandingsTable: {
                        StandingsLists: [driverList(1955, 7, 'Juan', 'Fangio', 'Mercedes')],
                    },
                },
            })
            .mockResolvedValueOnce({ MRData: { StandingsTable: { StandingsLists: [] } } });

        const result = await fetchSeasonStandings(1955);
        if (!result.ok) throw new Error('expected success');
        expect(result.data.drivers[0]).toMatchObject({
            position: 1,
            name: 'Juan Fangio',
            team: 'Mercedes',
            points: 400,
        });
        expect(result.data.constructors).toEqual([]);
    });
});
