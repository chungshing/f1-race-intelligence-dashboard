import { useRaceResults } from '@/hooks/useRaceResults';
import { useRaceWeekends } from '@/hooks/useRaceWeekends';
import { useSeasonSelection } from '@/hooks/useSeasonSelection';
import { getDashboardSeason } from '@/lib/dashboardSeason';
import type { DriverLookup, mapSessionChampionship } from '@/lib/sessionChampionship';
import { useQuery } from '@tanstack/react-query';
import type { SessionRosters } from '@/lib/sessionRosters';
import { parseJsonField } from '@/utils/form';
import { useMemo } from 'react';

const FIVE_MINUTES = 5 * 60 * 1000;

export function useSessionRoster(sessionKey: number | null) {
    const { data } = useQuery({
        queryKey: ['sessionRoster', sessionKey],
        enabled: sessionKey != null,
        staleTime: FIVE_MINUTES,
        queryFn: async () => {
            const response = await fetch(`/api/championship?view=roster&session=${sessionKey}`);
            if (!response.ok) throw new Error('Session roster unavailable');
            return (await response.json()) as DriverLookup;
        },
    });
    return data;
}

export function useDashboardSeason() {
    const { season, selectSeason } = useSeasonSelection();
    const calendar = useRaceWeekends();
    const results = useRaceResults();
    const data = useMemo(
        () => getDashboardSeason(season, calendar.data, results.data),
        [season, calendar.data, results.data]
    );
    const sessionKey = data.standingsSession?.session_key;
    const meetingKey = data.standingsSession?.meeting_key;
    const refs = data.rows.filter(r => /^(race|sprint|sprint race|qualifying)$/i.test(r.session_name))
        .map(r => `${r.meeting_key}:${r.session_key}`).join(',');
    const query = useQuery({
        queryKey: ['seasonChampionship', season, meetingKey, sessionKey, refs],
        enabled: sessionKey != null && meetingKey != null,
        staleTime: FIVE_MINUTES,
        queryFn: async () => {
            const response = await fetch(`/api/championship?meeting=${meetingKey}&session=${sessionKey}&sessions=${refs}`);
            if (!response.ok) throw new Error('Season standings unavailable');
            const result = (await response.json()) as ReturnType<typeof mapSessionChampionship> & { rosters: SessionRosters };
            result.rosters ??= {};
            result.lookup = { ...result.lookup };
            // A substitute may still have points after leaving the race roster. Match
            // only classifications from this season, newest first, never by number across years.
            for (const row of data.priorRaces) {
                const entries = parseJsonField(row.classification_json);
                const missing = result.drivers.filter(driver => !result.lookup[driver.driverNumber] &&
                    entries.some(entry => entry.driverNumber === driver.driverNumber));
                if (!missing.length) continue;
                const history = result.rosters[row.session_key] ?? {};
                for (const driver of missing) {
                    const info = history[driver.driverNumber];
                    if (!info) continue;
                    result.lookup[driver.driverNumber] = info;
                    Object.assign(driver, { driverName: info.name, teamName: info.team,
                        teamColor: info.teamColor.slice(1), headshotUrl: info.headshotUrl });
                }
            }
            return result;
        },
    });

    return {
        season, selectSeason, ...data,
        rows: data.rows.map(row => ({ ...row, roster: query.data?.rosters[row.session_key] })),
        calendarLoading: calendar.loading,
        calendarError: calendar.error,
        loading: calendar.loading || results.loading || (sessionKey != null && query.isPending),
        error: Boolean(calendar.error || results.error || query.error),
        drivers: query.data?.drivers ?? [],
        teams: query.data?.teams ?? [],
        lookup: query.data?.lookup ?? {},
    };
}
