import { expect, it, vi } from 'vitest';
import { fetchDriverCareer } from '@/lib/history';
import { jolpica, jolpicaTotal } from '@/lib/jolpica';

vi.mock('@/lib/jolpica', async (original) => ({
    ...(await original<typeof import('@/lib/jolpica')>()),
    jolpica: vi.fn(),
    jolpicaTotal: vi.fn(),
}));

it.each([
    ['antonelli', 1], ['another', 0], [null, null],
] as const)('distinguishes a championship, zero and incomplete coverage (%s)', async (id, expected) => {
    const driver = { driverId: 'antonelli', givenName: 'Andrea Kimi', familyName: 'Antonelli' };
    vi.mocked(jolpicaTotal).mockResolvedValue(23);
    vi.mocked(jolpica)
        .mockResolvedValueOnce({ MRData: { DriverTable: { Drivers: [driver] } } })
        .mockResolvedValueOnce({ MRData: { total: '1', SeasonTable: { Seasons: [{ season: '2026' }] } } })
        .mockResolvedValueOnce(id ? { MRData: { StandingsTable: { StandingsLists: [{
            season: '2026', round: '23', DriverStandings: [{
                Driver: { ...driver, driverId: id }, position: '1', points: '442', wins: '10',
            }],
        }] } } } : null);
    const result = await fetchDriverCareer('Kimi Antonelli');
    expect(result.ok && result.data.titles).toBe(expected);
    expect(result.ok && result.data.failed.includes('titles')).toBe(id === null);
});
