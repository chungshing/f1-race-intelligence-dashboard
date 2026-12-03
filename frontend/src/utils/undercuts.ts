import type { Replay, ReplayDriverState, ReplayFrame } from '@/utils/replay';

/** Cars closer than this before the first stop count as being in a pit-stop fight. */
export const MAX_GAP_SECONDS = 3.5;
/** The second car must stop within this many laps of the first. */
export const MAX_LAPS_BETWEEN_STOPS = 8;

export type BattleOutcome = 'undercut' | 'overcut' | 'held';

export interface StopBattle {
    /** Lap the first car pitted */
    lap: number;
    /** Car that pitted first */
    first: number;
    /** Car that pitted later */
    second: number;
    /** Lap the second car pitted */
    secondLap: number;
    /** Seconds between the two cars on the lap before the first stop */
    gapSeconds: number;
    aheadBefore: number;
    aheadAfter: number;
    /**
     * undercut: the car that stopped first came out ahead of a car that was in front of it.
     * overcut: the car that stayed out longer got ahead of one that stopped first.
     * held: nobody changed places.
     */
    outcome: BattleOutcome;
}

const stateOf = (frame: ReplayFrame, driver: number): ReplayDriverState | undefined =>
    frame.drivers.find((d) => d.driverNumber === driver);

const gapToLeader = (state: ReplayDriverState): number | null =>
    state.position === 1 ? 0 : state.gapSeconds;

/**
 * Finds pairs of neighbouring cars that stopped a few laps apart under green flags,
 * and checks who was ahead before the stops and after them.
 */
export function findStopBattles(replay: Replay): StopBattle[] {
    const { frames, maxLap } = replay;

    const pitLaps = new Map<number, number[]>();
    for (const frame of frames) {
        if (frame.lap < 2) continue;
        for (const d of frame.drivers) {
            if (!d.pittedThisLap) continue;
            pitLaps.set(d.driverNumber, [...(pitLaps.get(d.driverNumber) ?? []), frame.lap]);
        }
    }

    const battles: StopBattle[] = [];

    for (const [first, laps] of pitLaps) {
        for (const lap of laps) {
            const before = frames[lap - 1];
            const firstBefore = stateOf(before, first);
            if (!firstBefore || firstBefore.position === null || firstBefore.out) continue;
            if (firstBefore.lapsDown > 0) continue;

            // The car directly in front (-1) and directly behind (+1).
            for (const step of [-1, 1]) {
                const rival = before.drivers.find(
                    (d) => d.position === (firstBefore.position as number) + step
                );
                if (!rival || rival.out || rival.lapsDown > 0) continue;

                const secondLap = (pitLaps.get(rival.driverNumber) ?? []).find(
                    (m) => m > lap && m - lap <= MAX_LAPS_BETWEEN_STOPS
                );
                if (secondLap === undefined) continue;
                // Both cars stopping on the same lap is a double stack, not a fight.
                if ((pitLaps.get(rival.driverNumber) ?? []).includes(lap)) continue;

                const settled = Math.min(secondLap + 1, maxLap);

                // Safety car, virtual safety car and red flag stops reshuffle the order for free.
                const window = frames.slice(lap - 1, settled + 1);
                if (window.some((f) => f.status !== 'green')) continue;

                const gapA = gapToLeader(firstBefore);
                const gapB = gapToLeader(rival);
                if (gapA === null || gapB === null) continue;
                const gap = Math.abs(gapA - gapB);
                if (gap > MAX_GAP_SECONDS) continue;

                const firstAfter = stateOf(frames[settled], first);
                const rivalAfter = stateOf(frames[settled], rival.driverNumber);
                if (
                    !firstAfter ||
                    !rivalAfter ||
                    firstAfter.position === null ||
                    rivalAfter.position === null
                ) {
                    continue;
                }

                const aheadBefore = step === -1 ? rival.driverNumber : first;
                const aheadAfter =
                    firstAfter.position < rivalAfter.position ? first : rival.driverNumber;

                let outcome: BattleOutcome = 'held';
                if (aheadBefore !== aheadAfter) {
                    outcome = aheadAfter === first ? 'undercut' : 'overcut';
                }

                battles.push({
                    lap,
                    first,
                    second: rival.driverNumber,
                    secondLap,
                    gapSeconds: gap,
                    aheadBefore,
                    aheadAfter,
                    outcome,
                });
            }
        }
    }

    return battles.sort((a, b) => a.lap - b.lap || a.first - b.first);
}
