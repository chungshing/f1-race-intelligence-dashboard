import { STALE } from '@/lib/cacheTimes';
import type { RawOvertake } from '@/utils/overtakes';
import { useQuery } from '@tanstack/react-query';

export function useOvertakes(sessionKey: number) {
    return useQuery({
        queryKey: ['overtakes', sessionKey],
        queryFn: async (): Promise<RawOvertake[]> => {
            const res = await fetch(`/api/overtakes?session=${sessionKey}`);
            if (!res.ok) throw new Error('Overtake data unavailable');
            return res.json();
        },
        staleTime: STALE.history,
        retry: 1,
    });
}
