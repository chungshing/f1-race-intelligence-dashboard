import { it, expect, vi } from 'vitest';
import { annualLeader } from '@/lib/seasons';

it('waits for Retry-After before retrying an annual championship lookup', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn()
        .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'Retry-After': '6' } }))
        .mockResolvedValueOnce(Response.json({ MRData: { StandingsTable: { StandingsLists: [{
            season: '2024', round: '24', DriverStandings: [{ position: '1', Driver: { driverId: 'max_verstappen' } }],
        }] } } }));
    vi.stubGlobal('fetch', fetchMock);
    try {
        const result = annualLeader(2024);
        await vi.advanceTimersByTimeAsync(5999);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1);
        expect(await result).toMatchObject({ complete: true, top: { Driver: { driverId: 'max_verstappen' } } });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    }
});
