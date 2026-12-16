export async function POST() {
    const backendUrl =
        process.env.BACKEND_BASE_URL ?? 'https://f1-race-intelligence-dashboard.onrender.com';

    try {
        const res = await fetch(`${backendUrl}/api/v1/automation/trigger`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: process.env.CRON_SECRET_TOKEN }),
        });
        return Response.json({}, { status: res.status });
    } catch {
        return Response.json({ error: 'Failed to reach backend' }, { status: 503 });
    }
}

export async function GET() {
    const backendUrl =
        process.env.BACKEND_BASE_URL ?? 'https://f1-race-intelligence-dashboard.onrender.com';

    try {
        const res = await fetch(`${backendUrl}/api/v1/automation/status`, { cache: 'no-store' });
        return Response.json(await res.json(), { status: res.status });
    } catch {
        return Response.json({ error: 'Failed to reach backend' }, { status: 503 });
    }
}
