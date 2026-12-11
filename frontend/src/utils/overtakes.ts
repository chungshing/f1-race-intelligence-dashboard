import type { SupabaseLapRow } from '@/types/laps';
import type { PitStop } from '@/types/results';
import { isLapUnderSafetyCar, type SafetyCarWindow } from '@/utils/raceControl';

export interface RawOvertake {
    date: string;
    overtakingDriver: number;
    overtakenDriver: number;
    /** Position of the overtaking driver after the pass */
    position: number;
}

/**
 * on-track: a real pass.
 * pit: one of the cars was in or around a pit stop, so the order changed for another reason.
 * safety-car: the order changed under the safety car.
 */
export type OvertakeKind = 'on-track' | 'pit' | 'safety-car';

export interface ClassifiedOvertake extends RawOvertake {
    lap: number | null;
    kind: OvertakeKind;
}

export interface DriverCount {
    driverNumber: number;
    count: number;
}

export interface OvertakeSummary {
    total: number;
    onTrack: ClassifiedOvertake[];
    excludedPit: number;
    excludedSafetyCar: number;
    lapOnePasses: number;
    /** On-track passes on every lap from 1 to the last, with zeros filled in */
    byLap: { lap: number; count: number }[];
    topPassers: DriverCount[];
    topPassed: DriverCount[];
    forTheLead: ClassifiedOvertake[];
}

/** Cars that stopped this many laps before or after a pass are treated as pit-stop reshuffles. */
const PIT_LAP_MARGIN = 1;
/** Used when a pass cannot be matched to a lap: how close to a pit entry it counts as pit-related. */
const PIT_TIME_MARGIN_MS = 45_000;
const TOP_N = 5;

function tally(drivers: number[]): DriverCount[] {
    const counts = new Map<number, number>();
    for (const d of drivers) counts.set(d, (counts.get(d) ?? 0) + 1);
    return [...counts.entries()]
        .map(([driverNumber, count]) => ({ driverNumber, count }))
        .sort((a, b) => b.count - a.count || a.driverNumber - b.driverNumber)
        .slice(0, TOP_N);
}

/**
 * OpenF1's overtake feed also records position changes that come from pit stops and penalties.
 * This separates the real on-track passes from those, using the pit stops and safety car periods.
 */
export function analyseOvertakes(
    raw: RawOvertake[],
    laps: SupabaseLapRow[],
    pitStops: PitStop[],
    safetyCarWindows: SafetyCarWindow[]
): OvertakeSummary {
    // Each driver's laps with their start and end times, to find which lap a pass happened on.
    const lapsByDriver = new Map<number, { lap: number; start: number; end: number }[]>();
    let maxLap = 0;
    for (const l of laps) {
        maxLap = Math.max(maxLap, l.lap_number);
        const start = l.date_start ? Date.parse(l.date_start) : NaN;
        if (!Number.isFinite(start)) continue;
        const end = start + (l.lap_duration ? l.lap_duration * 1000 : 0);
        const list = lapsByDriver.get(l.driver_number) ?? [];
        list.push({ lap: l.lap_number, start, end });
        lapsByDriver.set(l.driver_number, list);
    }
    for (const list of lapsByDriver.values()) list.sort((a, b) => a.start - b.start);

    const lapAt = (driver: number, time: number): number | null => {
        const list = lapsByDriver.get(driver);
        if (!list) return null;
        // The last lap that had already started, if the time falls inside it.
        let found: { lap: number; start: number; end: number } | undefined;
        for (const entry of list) {
            if (entry.start <= time) found = entry;
            else break;
        }
        return found && (time <= found.end || found.end === found.start) ? found.lap : null;
    };

    const pitLapsByDriver = new Map<number, number[]>();
    const pitTimesByDriver = new Map<number, number[]>();
    for (const p of pitStops) {
        pitLapsByDriver.set(p.driver_number, [
            ...(pitLapsByDriver.get(p.driver_number) ?? []),
            p.lap_number,
        ]);
        const t = Date.parse(p.date);
        if (Number.isFinite(t)) {
            pitTimesByDriver.set(p.driver_number, [
                ...(pitTimesByDriver.get(p.driver_number) ?? []),
                t,
            ]);
        }
    }

    const nearPit = (driver: number, lap: number | null, time: number) => {
        if (lap !== null) {
            return (pitLapsByDriver.get(driver) ?? []).some(
                (l) => Math.abs(l - lap) <= PIT_LAP_MARGIN
            );
        }
        return (pitTimesByDriver.get(driver) ?? []).some(
            (t) => Math.abs(t - time) <= PIT_TIME_MARGIN_MS
        );
    };

    const classified: ClassifiedOvertake[] = raw.map((o) => {
        const time = Date.parse(o.date);
        const lap = lapAt(o.overtakingDriver, time) ?? lapAt(o.overtakenDriver, time);

        let kind: OvertakeKind = 'on-track';
        if (nearPit(o.overtakingDriver, lap, time) || nearPit(o.overtakenDriver, lap, time)) {
            kind = 'pit';
        } else if (lap !== null && isLapUnderSafetyCar(lap, safetyCarWindows)) {
            kind = 'safety-car';
        }
        return { ...o, lap, kind };
    });

    const onTrack = classified.filter((o) => o.kind === 'on-track');

    const lapCounts = new Map<number, number>();
    for (const o of onTrack) {
        if (o.lap !== null) lapCounts.set(o.lap, (lapCounts.get(o.lap) ?? 0) + 1);
    }

    return {
        total: raw.length,
        onTrack,
        excludedPit: classified.filter((o) => o.kind === 'pit').length,
        excludedSafetyCar: classified.filter((o) => o.kind === 'safety-car').length,
        lapOnePasses: onTrack.filter((o) => o.lap === 1).length,
        byLap: Array.from({ length: maxLap }, (_, i) => ({
            lap: i + 1,
            count: lapCounts.get(i + 1) ?? 0,
        })),
        topPassers: tally(onTrack.map((o) => o.overtakingDriver)),
        topPassed: tally(onTrack.map((o) => o.overtakenDriver)),
        forTheLead: onTrack.filter((o) => o.position === 1),
    };
}
