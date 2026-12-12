'use client';

import AppLayout from '@/components/layout/AppLayout';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useSeasonChampions, useSeasonStandings } from '@/hooks/useSeasons';
import type { SeasonChampion } from '@/lib/seasons';
import { historicTeamColor } from '@/utils/historicTeamColors';
import { TABLE_CONTAINER_CLASS } from '@/utils/styles';
import { ChevronDown, Crown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeading } from '@/components/ui/PageHeading';

const GOLD = '#fbbf24';

function TeamDot({ team }: { team: string }) {
    return (
        <span
            className='inline-block h-2 w-2 shrink-0 rounded-full'
            style={{ backgroundColor: historicTeamColor(team) }}
        />
    );
}

function SeasonDetail({ season, provisional }: { season: number; provisional: boolean }) {
    const { data, isPending, isError } = useSeasonStandings(season);

    if (isPending) {
        return <div className='mx-4 mb-4 h-48 animate-pulse rounded-lg bg-zinc-900/60' />;
    }
    if (isError || !data) {
        return (
            <p className='px-5 pb-4 text-sm text-zinc-400'>Standings are unavailable right now.</p>
        );
    }

    return (
        <div className='grid grid-cols-1 gap-6 px-5 pb-5 pt-1 lg:grid-cols-2'>
            <div>
                <h4 className='mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500'>
                    {provisional ? `Drivers after round ${data.round}` : 'Final drivers standings'}
                </h4>
                <ol className='divide-y divide-zinc-900 rounded-lg border border-zinc-800/80'>
                    {data.drivers.slice(0, 10).map((d) => (
                        <li key={d.position} className='flex items-center gap-3 px-3 py-2 text-sm'>
                            <span className='w-5 text-right font-mono text-xs text-zinc-500'>
                                {d.position}
                            </span>
                            <TeamDot team={d.team} />
                            <span className='min-w-0 flex-1 truncate text-zinc-100'>{d.name}</span>
                            <span className='font-mono text-xs text-zinc-400'>{d.points} pts</span>
                        </li>
                    ))}
                </ol>
            </div>

            {data.constructors.length > 0 && (
                <div>
                    <h4 className='mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500'>
                        {provisional
                            ? `Constructors after round ${data.round}`
                            : 'Final constructors standings'}
                    </h4>
                    <ol className='divide-y divide-zinc-900 rounded-lg border border-zinc-800/80'>
                        {data.constructors.slice(0, 10).map((t) => (
                            <li
                                key={t.position}
                                className='flex items-center gap-3 px-3 py-2 text-sm'
                            >
                                <span className='w-5 text-right font-mono text-xs text-zinc-500'>
                                    {t.position}
                                </span>
                                <TeamDot team={t.name} />
                                <span className='min-w-0 flex-1 truncate text-zinc-100'>
                                    {t.name}
                                </span>
                                <span className='font-mono text-xs text-zinc-400'>
                                    {t.points} pts
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
        </div>
    );
}

function SeasonRow({
    champion,
    isOpen,
    onToggle,
}: {
    champion: SeasonChampion;
    isOpen: boolean;
    onToggle: () => void;
}) {
    return (
        <div className='border-b border-zinc-900 last:border-b-0'>
            <button
                type='button'
                onClick={onToggle}
                aria-expanded={isOpen}
                aria-controls={`season-${champion.season}-standings`}
                id={`season-${champion.season}-toggle`}
                className='grid w-full grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-900/40'
            >
                <span className='font-mono text-sm font-bold text-zinc-300'>{champion.season}</span>

                <span className='min-w-0'>
                    <span className='flex items-center gap-1.5 truncate text-sm font-bold text-zinc-100'>
                        <Crown
                            className='h-3.5 w-3.5 shrink-0'
                            style={{ color: champion.provisional ? '#71717a' : GOLD }}
                            aria-hidden='true'
                        />
                        {champion.driver.name}
                        {champion.provisional && (
                            <span className='rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-300'>
                                Leader
                            </span>
                        )}
                    </span>
                    <span className='mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400'>
                        <TeamDot team={champion.driver.team} />
                        {champion.driver.team}
                    </span>
                </span>

                <span className='flex items-center gap-2'>
                    <span className='text-right font-mono text-xs text-zinc-400'>
                        {champion.driver.points} pts
                        <span className='block text-[10px] text-zinc-600'>
                            {champion.driver.wins} {champion.driver.wins === 1 ? 'win' : 'wins'}
                        </span>
                    </span>
                    <ChevronDown
                        className={`h-4 w-4 text-zinc-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                </span>
            </button>

            {isOpen && (
                <div
                    id={`season-${champion.season}-standings`}
                    role='region'
                    aria-labelledby={`season-${champion.season}-toggle`}
                >
                    <SeasonDetail season={champion.season} provisional={champion.provisional} />
                </div>
            )}
        </div>
    );
}

export default function SeasonsPage() {
    usePageTitle('Seasons');

    const currentDecade = Math.floor(new Date().getFullYear() / 10) * 10;
    const decades = useMemo(
        () =>
            Array.from(
                { length: (currentDecade - 1950) / 10 + 1 },
                (_, i) => currentDecade - i * 10
            ),
        [currentDecade]
    );

    const [decade, setDecade] = useState(currentDecade);
    const [openSeason, setOpenSeason] = useState<number | null>(null);
    const { data, isPending, isError } = useSeasonChampions(decade);

    return (
        <AppLayout>
            <div className='space-y-6'>
                <PageHeading eyebrow='Archive' title='Seasons' description='World champions since 1950. Open any season for its final or current standings.' />

                <div className='flex flex-wrap gap-1.5'>
                    {decades.map((d) => (
                        <button
                            key={d}
                            type='button'
                            onClick={() => {
                                setDecade(d);
                                setOpenSeason(null);
                            }}
                            aria-pressed={decade === d}
                            className={`min-h-10 rounded-lg border px-3 text-xs font-bold transition-colors ${
                                decade === d
                                    ? 'border-zinc-700 bg-zinc-800 text-zinc-100'
                                    : 'border-zinc-800 text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200'
                            }`}
                        >
                            {d}s
                        </button>
                    ))}
                </div>

                {isPending && (
                    <div className='space-y-2'>
                        <div className='h-72 animate-pulse rounded-xl border border-zinc-800/50 bg-zinc-900/40' />
                        <p className='text-center text-xs text-zinc-500'>
                            Loading the {decade}s. The first visit takes a few seconds.
                        </p>
                    </div>
                )}

                {isError && (
                    <p className='text-sm text-zinc-400'>
                        Season history is unavailable right now. Please try again shortly.
                    </p>
                )}

                {data && (
                    <div className={TABLE_CONTAINER_CLASS}>
                        {data.map((champion) => (
                            <SeasonRow
                                key={champion.season}
                                champion={champion}
                                isOpen={openSeason === champion.season}
                                onToggle={() =>
                                    setOpenSeason((s) =>
                                        s === champion.season ? null : champion.season
                                    )
                                }
                            />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
