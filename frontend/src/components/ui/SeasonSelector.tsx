'use client';

import { SEASON_OPTIONS, SeasonYear } from '@/hooks/useSeasonSelection';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

export function SeasonSelector({
    season,
    onChange,
    className = 'w-40',
}: {
    season: SeasonYear;
    onChange: (value: string) => void;
    className?: string;
}) {
    return (
        <SegmentedControl
            options={SEASON_OPTIONS}
            value={String(season)}
            onChange={onChange}
            label='Select season'
            className={className}
        />
    );
}
