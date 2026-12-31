import { isSprintSession } from '@/lib/racePoints';
import type { RaceWeekend } from '@/types/race';
import type { DriverResult, SupabaseRaceResultRow } from '@/types/results';
import { parseJsonField } from '@/utils/form';

function isGrandPrix(name: string) {
    return name.trim().toLowerCase() === 'race';
}

function isScoring(name: string) {
    return isGrandPrix(name) || isSprintSession(name.trim());
}

function sessionName(name: string) {
    return isSprintSession(name.trim()) ? 'sprint' : name.trim().toLowerCase();
}

export function getDashboardSeason(
    year: number,
    weekends: RaceWeekend[],
    results: SupabaseRaceResultRow[],
    now = Date.now()
) {
    const races = weekends.filter((race) => race.year === year);
    const byMeeting = new Map(races.map((race) => [race.meetingKey, race]));
    const rows = results.filter((row) => byMeeting.has(row.meeting_key));
    const completed = rows.flatMap((row) => {
        if (!isScoring(row.session_name)) return [];
        const race = byMeeting.get(row.meeting_key)!;
        const session = race.sessions.find(
            (item) => sessionName(item.sessionName) === sessionName(row.session_name)
        );
        const endedAt = Date.parse(session?.dateEnd || session?.dateStart || '');
        const classification = parseJsonField<DriverResult>(row.classification_json);
        if (!Number.isFinite(endedAt) || endedAt > now || !Array.isArray(classification) ||
            !classification.some((driver) => driver.position != null)) return [];
        return [{ race, row, endedAt }];
    }).sort((a, b) => b.endedAt - a.endedAt || b.row.session_key - a.row.session_key);

    const scoringKeys = new Set(completed.map(({ row }) => row.session_key));
    const seasonRows = rows.filter((row) => !isScoring(row.session_name) || scoringKeys.has(row.session_key));

    const latestGrandPrix = completed.find(({ row }) => isGrandPrix(row.session_name));
    return {
        races,
        rows: seasonRows,
        latestRace: latestGrandPrix?.race ?? null,
        latestRaceSession: latestGrandPrix?.row ?? null,
        priorRaces: completed.slice(1).map(({ row }) => row),
        standingsSession: completed[0]?.row ?? null,
    };
}
