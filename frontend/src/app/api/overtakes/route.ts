import { fetchOvertakes } from '@/lib/overtakes';

const CACHE = 'public, s-maxage=86400, stale-while-revalidate=604800';

export async function GET(request: Request) {
    const sessionKey = Number(new URL(request.url).searchParams.get('session'));

    const result = await fetchOvertakes(sessionKey);
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });

    return Response.json(result.data, { headers: { 'Cache-Control': CACHE } });
}
