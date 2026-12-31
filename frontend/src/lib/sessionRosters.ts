import { mapSessionRoster, type DriverLookup, type SessionDriver } from './sessionChampionship';

export type SessionRef = { meeting_key: number; session_key: number };
export type SessionRosters = Record<number, DriverLookup>;

// Request a bounded range rather than one call per round. The bounds are
// transport filters only. Membership must match BOTH keys, never proximity.
export async function loadSessionRosters(refs: SessionRef[]): Promise<SessionRosters> {
    const result: SessionRosters = {};
    if (!refs.length) return result;
    const keys = refs.map(r => r.session_key);
    const low = Math.min(...keys);
    const high = Math.max(...keys);
    if (high - low > 1000) return result;
    const filter = low === high ? `session_key=${low}` :
        `session_key%3E${low - 1}&session_key%3C${high + 1}`;
    try {
        const response = await fetch(`https://api.openf1.org/v1/drivers?${filter}`, {
            next: { revalidate: 300 },
            signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) return result;
        const rows: SessionDriver[] = await response.json();
        if (!Array.isArray(rows)) return result;
        for (const ref of refs) {
            result[ref.session_key] = mapSessionRoster(ref.session_key,
                rows.filter(r => r.meeting_key === ref.meeting_key));
        }
    } catch {
        // Missing history must not invalidate confirmed championship totals.
    }
    return result;
}
