import { STALE } from '@/lib/cacheTimes';
import type { SeasonChampion, SeasonStandings } from '@/lib/seasons';
import { useQuery } from '@tanstack/react-query';

export function useSeasonChampions(decade: number) {
    return useQuery({
        queryKey: ['seasonChampions', decade],
        queryFn: async (): Promise<SeasonChampion[]> => {
            const res = await fetch(`/api/history/seasons?decade=${decade}`);
            if (!res.ok) throw new Error('Season history unavailable');
            return res.json();
        },
        staleTime: STALE.history,
        retry: 1,
    });
}

export function useSeasonStandings(year: number | null) {
    return useQuery({
        queryKey: ['seasonStandings', year],
        queryFn: async (): Promise<SeasonStandings> => {
            const res = await fetch(`/api/history/season?year=${year}`);
            if (!res.ok) throw new Error('Season standings unavailable');
            return res.json();
        },
        enabled: year !== null,
        staleTime: STALE.history,
        retry: 1,
    });
}
