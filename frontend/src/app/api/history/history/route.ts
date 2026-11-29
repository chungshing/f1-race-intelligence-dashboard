import { fetchSeasonStandings } from '@/lib/seasons';

const CACHE = 'public, s-maxage=86400, stale-while-revalidate=604800';

export async function GET(request: Request) {
    const year = Number(new URL(request.url).searchParams.get('year'));

    const result = await fetchSeasonStandings(year);
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });

    return Response.json(result.data, { headers: { 'Cache-Control': CACHE } });
}
