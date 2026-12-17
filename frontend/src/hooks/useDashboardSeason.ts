import { useRaceResults } from '@/hooks/useRaceResults';
import { useRaceWeekends } from '@/hooks/useRaceWeekends';
import { useSeasonSelection } from '@/hooks/useSeasonSelection';
import { getDashboardSeason } from '@/lib/dashboardSeason';
import type { DriverLookup, mapSessionChampionship } from '@/lib/sessionChampionship';
import { useQuery } from '@tanstack/react-query';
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
    const query = useQuery({
        queryKey: ['seasonChampionship', season, meetingKey, sessionKey],
        enabled: sessionKey != null && meetingKey != null,
        staleTime: FIVE_MINUTES,
        queryFn: async () => {
            const response = await fetch(`/api/championship?meeting=${meetingKey}&session=${sessionKey}`);
            if (!response.ok) throw new Error('Season standings unavailable');
            return (await response.json()) as ReturnType<typeof mapSessionChampionship>;
        },
    });

    return {
        season, selectSeason, ...data,
        calendarLoading: calendar.loading,
        calendarError: calendar.error,
        loading: calendar.loading || results.loading || (sessionKey != null && query.isPending),
        error: Boolean(calendar.error || results.error || query.error),
        drivers: query.data?.drivers ?? [],
        teams: query.data?.teams ?? [],
        lookup: query.data?.lookup ?? {},
    };
}
