import { fetchTrackOutline } from '@/lib/track';

// A circuit's shape never changes, so a response can be reused for a long time.
const CACHE = 'public, s-maxage=2592000, stale-while-revalidate=604800';

export async function GET(request: Request) {
    const params = new URL(request.url).searchParams;

    const result = await fetchTrackOutline({
        sessionKey: Number(params.get('session')),
        driverNumber: Number(params.get('driver')),
        start: params.get('start') ?? '',
        end: params.get('end') ?? '',
    });
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });

    return Response.json(result.data, { headers: { 'Cache-Control': CACHE } });
}
