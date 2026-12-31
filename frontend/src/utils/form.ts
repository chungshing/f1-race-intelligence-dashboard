import { getChronologicalMeetingOrder } from '@/lib/racePoints';
import type { RaceWeekend } from '@/types/race';
import { SupabaseRaceResultRow } from '@/types/results';

export interface DriverFormEntry {
    driverNumber: number;
    results: (number | 'DNF' | 'DNS' | 'DSQ' | null)[];
}

export interface PodiumEntry {
    position: 1 | 2 | 3;
    driverNumber: number;
    gapToLeader: string;
}

export function parseJsonField<T>(raw: string | T[] | undefined): T[] {
    if (!raw) return [];
    if (typeof raw === 'string') {
        try {
            return JSON.parse(raw);
        } catch {
            return [];
        }
    }
    return raw;
}

function chronological(rows: SupabaseRaceResultRow[], calendar: RaceWeekend[]) {
    const order = new Map(getChronologicalMeetingOrder(calendar).map((key, index) => [key, index]));
    return rows.filter((r) => r.session_name === 'Race')
        .sort((a, b) => (order.get(a.meeting_key) ?? -1) - (order.get(b.meeting_key) ?? -1));
}

export function buildPodium(raceRows: SupabaseRaceResultRow[], calendar: RaceWeekend[]): PodiumEntry[] {
    const mainRace = chronological(raceRows, calendar).at(-1);

    if (!mainRace) return [];

    const classification = parseJsonField(mainRace.classification_json);

    return classification
        .filter((d) => d.position && [1, 2, 3].includes(d.position))
        .map((d) => ({
            position: d.position as 1 | 2 | 3,
            driverNumber: d.driverNumber,
            gapToLeader: d.gapToLeader,
        }))
        .sort((a, b) => a.position - b.position);
}

export function buildRecentForm(
    allRaceRows: SupabaseRaceResultRow[],
    driverNumbers: number[],
    limit = 5,
    calendar: RaceWeekend[] = []
): DriverFormEntry[] {
    const racesSorted = chronological(allRaceRows, calendar).slice(-limit);

    return driverNumbers.map((driverNumber) => ({
        driverNumber,
        results: racesSorted.map((race) => {
            const classification = parseJsonField(race.classification_json);
            const entry = classification.find((d) => d.driverNumber === driverNumber);
            if (!entry) return null;
            if (entry.dnf) return 'DNF';
            if (entry.dns) return 'DNS';
            if (entry.dsq) return 'DSQ';
            return entry.position;
        }),
    }));
}
