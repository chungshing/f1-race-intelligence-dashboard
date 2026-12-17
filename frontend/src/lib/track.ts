import type { TrackOutline, TrackPoint } from '@/utils/trackMap';

const BASE = 'https://api.openf1.org/v1';
const ONE_MONTH = 30 * 24 * 60 * 60;
const MAX_WINDOW_MS = 5 * 60 * 1000;
const MAX_POINTS = 300;
const MIN_POINTS = 40;

const HEADERS = {
    'User-Agent': 'F1PitwallDashboard/1.0 (+https://f1-race-intelligence-dashboard.vercel.app)',
    Accept: 'application/json',
};

// Matches a timestamp like 2027-06-01T12:00:00 or 2027-06-01T12:00:00.123, as OpenF1 filters use.
const NAIVE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?$/;

export type TrackResult =
    | { ok: true; data: TrackOutline }
    | { ok: false; status: number; error: string };

const fail = (status: number, error: string) => ({ ok: false as const, status, error });

interface RawLocation {
    x: number;
    y: number;
    date: string;
}

/** The path one car took over one lap, from OpenF1's location data (about 3.7 samples a second). */
export async function fetchTrackOutline(input: {
    sessionKey: number;
    driverNumber: number;
    start: string;
    end: string;
}): Promise<TrackResult> {
    const { sessionKey, driverNumber, start, end } = input;

    if (!Number.isInteger(sessionKey) || sessionKey <= 0) return fail(400, 'invalid session');
    if (!Number.isInteger(driverNumber) || driverNumber <= 0 || driverNumber > 999) {
        return fail(400, 'invalid driver');
    }
    if (!NAIVE_ISO.test(start) || !NAIVE_ISO.test(end)) return fail(400, 'invalid time range');

    const windowMs = Date.parse(`${end}Z`) - Date.parse(`${start}Z`);
    if (!(windowMs > 0) || windowMs > MAX_WINDOW_MS)
        return fail(400, 'time range must be under 5 minutes');

    // start and end were checked against NAIVE_ISO above, so they only hold digits and - : . T
    const url = `${BASE}/location?session_key=${sessionKey}&driver_number=${driverNumber}&date%3E${start}&date%3C${end}`;

    let rows: RawLocation[];
    try {
        const res = await fetch(url, { headers: HEADERS, next: { revalidate: ONE_MONTH } });
        if (!res.ok) {
            console.warn(`OpenF1 ${res.status} for ${url}`);
            return fail(502, 'Track data unavailable');
        }
        rows = (await res.json()) as RawLocation[];
    } catch (error) {
        console.warn('OpenF1 location request failed', error);
        return fail(502, 'Track data unavailable');
    }

    const samples = (Array.isArray(rows) ? rows : [])
        .filter(
            (r) =>
                Number.isFinite(r.x) &&
                Number.isFinite(r.y) &&
                // The feed reports 0,0 while a car has no position fix.
                (r.x !== 0 || r.y !== 0) &&
                Number.isFinite(Date.parse(r.date))
        )
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

    if (samples.length < MIN_POINTS) return fail(404, 'No track data for this lap');

    const t0 = Date.parse(samples[0].date);
    const all: TrackPoint[] = samples.map((r) => ({ x: r.x, y: r.y, t: Date.parse(r.date) - t0 }));

    const step = Math.ceil(all.length / MAX_POINTS);
    const points = all.filter((_, i) => i % step === 0);
    const last = all[all.length - 1];
    if (points[points.length - 1] !== last) points.push(last);

    return { ok: true, data: { points, durationMs: last.t } };
}
