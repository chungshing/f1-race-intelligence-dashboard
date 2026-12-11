import type { RawOvertake } from '@/utils/overtakes';

const BASE = 'https://api.openf1.org/v1';
const ONE_DAY = 24 * 60 * 60;

const HEADERS = {
    'User-Agent': 'F1PitwallDashboard/1.0 (+https://f1-race-intelligence-dashboard.vercel.app)',
    Accept: 'application/json',
};

export type OvertakesResult =
    | { ok: true; data: RawOvertake[] }
    | { ok: false; status: number; error: string };

const fail = (status: number, error: string) => ({ ok: false as const, status, error });

interface Row {
    date: string;
    overtaking_driver_number: number;
    overtaken_driver_number: number;
    position: number;
}

/** Every recorded overtake in one session. OpenF1 marks this endpoint as beta and incomplete. */
export async function fetchOvertakes(sessionKey: number): Promise<OvertakesResult> {
    if (!Number.isInteger(sessionKey) || sessionKey <= 0) return fail(400, 'invalid session');

    const url = `${BASE}/overtakes?session_key=${sessionKey}`;
    try {
        const res = await fetch(url, { headers: HEADERS, next: { revalidate: ONE_DAY } });

        // OpenF1 answers a query with no matches with a 404, which here just means no data.
        if (res.status === 404) return { ok: true, data: [] };
        if (!res.ok) {
            console.warn(`OpenF1 ${res.status} for ${url}`);
            return fail(502, 'Overtake data unavailable');
        }

        const rows = (await res.json()) as Row[];
        const data = (Array.isArray(rows) ? rows : [])
            .filter(
                (r) =>
                    Number.isFinite(r.overtaking_driver_number) &&
                    Number.isFinite(r.overtaken_driver_number) &&
                    Number.isFinite(r.position) &&
                    Number.isFinite(Date.parse(r.date))
            )
            .map((r) => ({
                date: r.date,
                overtakingDriver: r.overtaking_driver_number,
                overtakenDriver: r.overtaken_driver_number,
                position: r.position,
            }))
            .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

        return { ok: true, data };
    } catch (error) {
        console.warn('OpenF1 overtakes request failed', error);
        return fail(502, 'Overtake data unavailable');
    }
}
