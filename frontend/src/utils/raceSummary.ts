import { buildStatusWindows, isRedFlag } from './raceControl';
import { DriverResult, RaceControlEvent, WeatherSnapshot } from '@/types/results';

export interface RaceSummary {
    safetyCars: number;
    virtualSafetyCars: number;
    redFlags: number;
    dnfs: number;
    wet: boolean;
}

export function buildRaceSummary(
    classification: DriverResult[],
    raceControl?: RaceControlEvent[] | null,
    weather?: WeatherSnapshot[] | null
): RaceSummary {
    const windows = buildStatusWindows(raceControl ?? [], Number.MAX_SAFE_INTEGER);
    const safetyCars = windows.filter(w => w.kind === 'SC').length;
    const virtualSafetyCars = windows.length - safetyCars;
    const redLaps = new Set<number | string | null>();

    for (const event of raceControl ?? []) {
        if (isRedFlag(event)) {
            redLaps.add(event.lapNumber ?? event.date);
        }
    }

    return {
        safetyCars,
        virtualSafetyCars,
        redFlags: redLaps.size,
        dnfs: classification.filter((d) => d.dnf).length,
        wet: (weather ?? []).some((w) => (w.rainfall ?? 0) > 0),
    };
}
