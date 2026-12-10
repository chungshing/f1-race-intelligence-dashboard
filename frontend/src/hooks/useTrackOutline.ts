import type { SupabaseLapRow } from '@/types/laps';
import { pickReferenceLap, type TrackOutline } from '@/utils/trackMap';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

/** The circuit's outline, drawn from the fastest lap of the race. Fetched once, then kept. */
export function useTrackOutline(sessionKey: number, laps: SupabaseLapRow[]) {
    const reference = useMemo(() => pickReferenceLap(laps), [laps]);

    const query = useQuery({
        queryKey: ['trackOutline', sessionKey, reference?.driverNumber, reference?.lapNumber],
        queryFn: async (): Promise<TrackOutline> => {
            const params = new URLSearchParams({
                session: String(sessionKey),
                driver: String(reference?.driverNumber),
                start: reference?.start ?? '',
                end: reference?.end ?? '',
            });
            const res = await fetch(`/api/track?${params}`);
            if (!res.ok) throw new Error('Track outline unavailable');
            return res.json();
        },
        enabled: reference !== null,
        staleTime: Infinity,
        retry: 1,
    });

    return {
        outline: query.data ?? null,
        referenceSeconds: reference?.durationSeconds ?? null,
        loading: reference !== null && query.isPending,
    };
}
