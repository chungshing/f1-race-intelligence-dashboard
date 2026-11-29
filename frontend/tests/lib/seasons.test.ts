import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/jolpica', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/jolpica')>()),
    jolpica: vi.fn(),
    jolpicaTotal: vi.fn(),
}));

import { jolpica, jolpicaTotal } from '@/lib/jolpica';
import { fetchSeasonChampions, fetchSeasonStandings } from '@/lib/seasons';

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

const teamList = (season: number, name: string) => ({
    season: String(season),
    round: '20',
    ConstructorStandings: [{ position: '1', points: '600', wins: '12', Constructor: { name } }],
});

describe('fetchSeasonChampions', () => {
    beforeEach(() => {
        mockJolpica.mockReset();
        mockTotal.mockReset();
    });

    it('pairs each season with its constructors champion, newest first', async () => {
        mockJolpica
            .mockResolvedValueOnce({
                MRData: {
                    StandingsTable: {
                        StandingsLists: [
                            driverList(1950, 7, 'Nino', 'Farina', 'Alfa Romeo'),
                            driverList(2024, 24, 'Max', 'Verstappen', 'Red Bull'),
                        ],
                    },
                },
            })
            .mockResolvedValueOnce({
                MRData: { StandingsTable: { StandingsLists: [teamList(2024, 'McLaren')] } },
            });
        mockTotal.mockResolvedValueOnce(24);

        const result = await fetchSeasonChampions();
        if (!result.ok) throw new Error('expected success');

        expect(result.data.map((c) => c.season)).toEqual([2024, 1950]);
        expect(result.data[0].team).toEqual({ name: 'McLaren', points: 600 });
        expect(result.data[1].team).toBeNull();
        expect(result.data[0].driver.name).toBe('Max Verstappen');
    });

    it('marks the newest season as provisional until every round has been raced', async () => {
        const standings = {
            MRData: {
                StandingsTable: {
                    StandingsLists: [driverList(2026, 21, 'Kimi', 'Antonelli', 'Mercedes')],
                },
            },
        };

        mockJolpica.mockResolvedValueOnce(standings).mockResolvedValueOnce({ MRData: {} });
        mockTotal.mockResolvedValueOnce(24);
        const running = await fetchSeasonChampions();
        if (!running.ok) throw new Error('expected success');
        expect(running.data[0].provisional).toBe(true);

        mockJolpica.mockResolvedValueOnce(standings).mockResolvedValueOnce({ MRData: {} });
        mockTotal.mockResolvedValueOnce(21);
        const finished = await fetchSeasonChampions();
        if (!finished.ok) throw new Error('expected success');
        expect(finished.data[0].provisional).toBe(false);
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
