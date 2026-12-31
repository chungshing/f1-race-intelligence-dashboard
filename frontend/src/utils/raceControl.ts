import type { StatusWindow } from './replay';
import { RaceControlEvent } from '@/types/results';

export type EventImportance = 'high' | 'milestone' | 'low';

const HIGH_PRIORITY_FLAGS = ['DOUBLE YELLOW', 'RED'];
const MILESTONE_FLAGS = ['CHEQUERED'];
const HIGH_PRIORITY_KEYWORDS = ['FIA STEWARDS', 'INCIDENT INVOLVING', 'PENALTY'];
const MILESTONE_KEYWORDS = ['SESSION STARTED', 'SESSION FINISHED'];

export function classifyImportance(event: RaceControlEvent): EventImportance {
    if (isRedFlag(event)) return 'high';
    if (event.category === 'SafetyCar') return 'high';

    if (event.flag && HIGH_PRIORITY_FLAGS.includes(event.flag)) return 'high';
    if (event.flag && MILESTONE_FLAGS.includes(event.flag)) return 'milestone';

    const message = event.message?.toUpperCase() ?? '';
    if (HIGH_PRIORITY_KEYWORDS.some((kw) => message.includes(kw))) return 'high';
    if (MILESTONE_KEYWORDS.some((kw) => message.includes(kw))) return 'milestone';

    return 'low';
}

export interface SafetyCarWindow {
    startLap: number;
    endLap: number;
    kind?: 'SC' | 'VSC';
}

export function getSafetyCarWindows(events: RaceControlEvent[]): SafetyCarWindow[] {
    return buildStatusWindows(events, Math.max(0, ...events.map(e => e.lapNumber ?? 0)))
        .map(({ start, end, kind }) => ({ startLap: start, endLap: end, kind }));
}

export function buildStatusWindows(raceControl: RaceControlEvent[], maxLap: number): StatusWindow[] {
    const windows: StatusWindow[] = [];
    let open: { start: number; kind: 'SC' | 'VSC' } | null = null;

    const events = [...raceControl].sort((a, b) => {
        const delta = Date.parse(a.date ?? '') - Date.parse(b.date ?? '');
        return Number.isFinite(delta) ? delta : (a.lapNumber ?? maxLap) - (b.lapNumber ?? maxLap);
    });
    let suspended = false;
    let lastLap = 0;
    for (const event of events) {
        const message = event.message?.toUpperCase() ?? '';
        const finished = event.flag === 'CHEQUERED' || message.includes('SESSION FINISHED');
        const lap = event.lapNumber ?? (finished ? maxLap : lastLap);
        lastLap = lap;
        if (finished || isRedFlag(event) || message.includes('SESSION ABORTED')) {
            if (open) windows.push({ ...open, end: lap });
            open = null;
            if (finished) break;
            suspended = true;
            continue;
        }
        if (/SESSION (STARTED|RESUMED)/.test(message)) suspended = false;
        if (suspended || event.category !== 'SafetyCar' || event.lapNumber == null) continue;
        const kind = /VIRTUAL|\bVSC\b/.test(message) ? 'VSC' : 'SC';
        if (message.includes('DEPLOYED')) {
            if (open && open.kind === kind) continue;
            if (open) windows.push({ ...open, end: Math.max(open.start, lap - 1) });
            open = { start: lap, kind };
        } else if (open && (message.includes('IN THIS LAP') || message.includes('ENDING'))) {
            windows.push({ ...open, end: lap });
            open = null;
        }
    }

    if (open) windows.push({ ...open, end: maxLap });
    return windows;
}

export function isLapUnderSafetyCar(lap: number, windows: SafetyCarWindow[]): boolean {
    return windows.some((w) => lap >= w.startLap && lap <= w.endLap);
}
export function isRedFlag(event: RaceControlEvent) {
    return (event.flag === 'RED' && (!event.scope || event.scope === 'Track')) ||
        /RED FLAG.*(?:RACE|SESSION) SUSPENDED/i.test(event.message ?? '');
}

// OpenF1 pit.date is the pit exit. Only separate visits that overlap a
// documented suspension on the same lap. Keep other long visits in the data.
export function suspensionVisits(pits: import('@/types/results').PitStop[], events: RaceControlEvent[]) {
    const ordered = events.filter(e => e.date).sort((a, b) => Date.parse(a.date!) - Date.parse(b.date!));
    const held = new Set<typeof pits[number]>();
    for (const event of ordered.filter(isRedFlag)) {
        const start = Date.parse(event.date!);
        const restart = ordered.find(e => Date.parse(e.date!) > start && /SESSION (STARTED|RESUMED)/i.test(e.message ?? ''));
        if (!restart) continue;
        const end = Date.parse(restart.date!);
        for (const pit of pits) {
            const exit = Date.parse(pit.date);
            if (pit.lap_number === event.lapNumber && exit >= end && exit - pit.lane_duration * 1000 < end) {
                held.add(pit);
            }
        }
    }
    return held;
}
