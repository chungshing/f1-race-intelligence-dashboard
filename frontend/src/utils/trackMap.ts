import type { SupabaseLapRow } from '@/types/laps';
import type { ReplayFrame } from '@/utils/replay';

export interface TrackPoint {
    x: number;
    y: number;
    /** Milliseconds since the start of the reference lap */
    t: number;
}

export interface TrackOutline {
    points: TrackPoint[];
    durationMs: number;
}

export interface ReferenceLap {
    driverNumber: number;
    lapNumber: number;
    durationSeconds: number;
    /** UTC, formatted the way the OpenF1 location endpoint expects (no time zone suffix) */
    start: string;
    end: string;
}

export interface CarOnTrack {
    driverNumber: number;
    position: number;
    /** 0 is the start/finish line, 0.5 is half a lap further round */
    fraction: number;
}

const naiveIso = (ms: number) => new Date(ms).toISOString().slice(0, -1);

/** The fastest clean lap of the race. A quick, unhindered lap traces the circuit best. */
export function pickReferenceLap(laps: SupabaseLapRow[]): ReferenceLap | null {
    const valid = laps.filter(
        (l) =>
            l.lap_number > 1 &&
            !l.is_pit_out_lap &&
            l.date_start !== null &&
            l.lap_duration !== null &&
            l.lap_duration > 0
    );
    if (valid.length === 0) return null;

    // Ignore timing glitches that are far quicker than any real lap.
    const sorted = valid.map((l) => l.lap_duration as number).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];

    let best: SupabaseLapRow | null = null;
    for (const lap of valid) {
        const duration = lap.lap_duration as number;
        if (duration < median * 0.75) continue;
        if (!best || duration < (best.lap_duration as number)) best = lap;
    }
    if (!best) return null;

    const startMs = Date.parse(best.date_start as string);
    if (!Number.isFinite(startMs)) return null;
    const durationSeconds = best.lap_duration as number;

    return {
        driverNumber: best.driver_number,
        lapNumber: best.lap_number,
        durationSeconds,
        start: naiveIso(startMs),
        // A little extra, so the lap closes up at the line.
        end: naiveIso(startMs + durationSeconds * 1000 + 500),
    };
}

/** The point on the outline reached this far through a lap, going by time. */
export function pointAtFraction(outline: TrackOutline, fraction: number): { x: number; y: number } {
    const { points, durationMs } = outline;
    const f = ((fraction % 1) + 1) % 1;
    const target = f * durationMs;

    let lo = 0;
    let hi = points.length - 1;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (points[mid].t <= target) lo = mid;
        else hi = mid;
    }

    const a = points[lo];
    const b = points[hi];
    const span = b.t - a.t;
    const k = span > 0 ? Math.min(Math.max((target - a.t) / span, 0), 1) : 0;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

/**
 * Where each car is when the leader crosses the line: the leader is on the line and every
 * other car is as far behind as its gap, measured in time. Lapped cars wrap round the lap.
 */
export function carsOnTrack(frame: ReplayFrame, lapSeconds: number): CarOnTrack[] {
    if (!(lapSeconds > 0)) return [];

    const cars: CarOnTrack[] = [];
    for (const d of frame.drivers) {
        if (d.out || d.position === null) continue;

        // On the grid there are no gaps yet, so space the cars out one slot behind another.
        const gap = frame.lap === 0 ? (d.position - 1) * 0.35 : d.position === 1 ? 0 : d.gapSeconds;
        if (gap === null) continue;

        const fraction = (((1 - gap / lapSeconds) % 1) + 1) % 1;
        cars.push({ driverNumber: d.driverNumber, position: d.position, fraction });
    }
    return cars;
}

export interface LabelRequest {
    id: number;
    x: number;
    y: number;
    text: string;
    /** Which side of its dot the label should go on first: -1 for left, 1 for right */
    prefer?: -1 | 1;
}

export interface PlacedLabel {
    id: number;
    x: number;
    y: number;
}

export interface Box {
    l: number;
    r: number;
    t: number;
    b: number;
}

const overlaps = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

/**
 * Puts a text label beside each dot without covering another label or dot, and keeps it inside
 * the picture. Labels are placed in the order given, so list the most important car first.
 * Sizes are in the same units as the coordinates.
 */
export function layoutLabels(
    items: LabelRequest[],
    fontSize: number,
    dotRadius: number,
    bounds: { minX: number; minY: number; maxX: number; maxY: number },
    reserved: Box[] = []
): PlacedLabel[] {
    const width = (text: string) => fontSize * 0.62 * text.length;
    const gap = dotRadius * 1.5;

    const dots: Box[] = items.map((i) => ({
        l: i.x - dotRadius,
        r: i.x + dotRadius,
        t: i.y - dotRadius,
        b: i.y + dotRadius,
    }));

    const placed: PlacedLabel[] = [];
    const taken: Box[] = [...reserved];

    for (const item of items) {
        const w = width(item.text);
        let best: { x: number; y: number; box: Box; score: number } | null = null;

        for (const reach of [1, 2.2, 3.6]) {
            // Mirror the list for a label that wants the left side, so that side is tried first.
            const side = item.prefer ?? 1;
            for (const [dx, dy] of [
                [1, -0.5],
                [-1, -0.5],
                [1, 1],
                [-1, 1],
                [0, -1.1],
                [0, 1.6],
            ].map(([x, y]) => [x * side, y]) as [number, number][]) {
                // x is the centre of the text, y its baseline.
                let cx = item.x + dx * (gap + w / 2) * (dx === 0 ? 0 : reach);
                let baseline = item.y + dy * (fontSize + gap * 0.4) * reach;
                cx = Math.min(Math.max(cx, bounds.minX + w / 2), bounds.maxX - w / 2);
                baseline = Math.min(Math.max(baseline, bounds.minY + fontSize), bounds.maxY);

                const box: Box = {
                    l: cx - w / 2,
                    r: cx + w / 2,
                    t: baseline - fontSize,
                    b: baseline + fontSize * 0.15,
                };
                const score =
                    taken.filter((t) => overlaps(box, t)).length * 3 +
                    dots.filter((d) => overlaps(box, d)).length;

                if (!best || score < best.score) best = { x: cx, y: baseline, box, score };
                if (score === 0) break;
            }
            if (best && best.score === 0) break;
        }

        if (best) {
            taken.push(best.box);
            placed.push({ id: item.id, x: best.x, y: best.y });
        }
    }
    return placed;
}

/** Dark or light text, whichever reads better on this background colour. */
export function readableOn(hex: string): string {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? [...clean].map((c) => c + c).join('') : clean;
    const n = Number.parseInt(full.slice(0, 6), 16);
    if (!Number.isFinite(n)) return '#f4f4f5';
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58 ? '#09090b' : '#fafafa';
}
