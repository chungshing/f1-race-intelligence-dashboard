import { fetchDecadeChampions } from '@/lib/seasons';

const CACHE = 'public, s-maxage=86400, stale-while-revalidate=604800';

export async function GET(request: Request) {
    const decade = Number(new URL(request.url).searchParams.get('decade'));

    const result = await fetchDecadeChampions(decade);
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });

    return Response.json(result.data, { headers: { 'Cache-Control': CACHE } });
}
