import type { PitStop, Stint } from '@/types/results';

// Pit visits can be drive-throughs, and tyre changes can occur under red flags.
// Mismatches are evidence of uncertainty, never a basis for inventing a new set.
export function conflicts(stint: Stint, pits: PitStop[]) {
    const own = pits.filter(p => p.driver_number === stint.driver_number);
    return own.length > 0 && (
        (stint.lap_start > 1 && !own.some(p => p.lap_number === stint.lap_start - 1)) ||
        own.some(p => p.lap_number >= stint.lap_start && p.lap_number < stint.lap_end)
    );
}
