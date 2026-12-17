import {
    mapSessionChampionship,
    mapSessionRoster,
    type SessionDriver,
    type SessionDriverStanding,
    type SessionTeamStanding,
} from '@/lib/sessionChampionship';
import { NextResponse } from 'next/server';

const BASE = 'https://api.openf1.org/v1';

async function getSessionRows<T>(endpoint: string, sessionKey: number): Promise<T[]> {
    const response = await fetch(`${BASE}/${endpoint}?session_key=${sessionKey}`, {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`OpenF1 ${endpoint}: ${response.status}`);
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error(`Unexpected OpenF1 ${endpoint} response`);
    return data as T[];
}

export async function GET(request: Request) {
    const params = new URL(request.url).searchParams;
    const sessionKey = Number(params.get('session'));
    const meetingKey = Number(params.get('meeting'));
    const rosterOnly = params.get('view') === 'roster';
    const validKey = (value: number) => Number.isSafeInteger(value) && value > 0;
    if (!validKey(sessionKey) || (!rosterOnly && !validKey(meetingKey))) {
        return NextResponse.json({ error: 'Invalid meeting or session key' }, { status: 400 });
    }
    try {
        const roster = getSessionRows<SessionDriver>('drivers', sessionKey).catch(() => []);
        if (rosterOnly) return NextResponse.json(mapSessionRoster(sessionKey, await roster));
        const [drivers, teams, driverRoster] = await Promise.all([
            getSessionRows<SessionDriverStanding>('championship_drivers', sessionKey),
            getSessionRows<SessionTeamStanding>('championship_teams', sessionKey),
            roster,
        ]);
        const result = mapSessionChampionship(meetingKey, sessionKey, drivers, teams, driverRoster);
        return NextResponse.json(result);
    } catch {
        return NextResponse.json({ error: 'Championship data is temporarily unavailable' }, { status: 502 });
    }
}
