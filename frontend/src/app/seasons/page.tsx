'use client';

import AppLayout from '@/components/layout/AppLayout';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useSeasonChampions, useSeasonStandings } from '@/hooks/useSeasons';
import type { SeasonChampion } from '@/lib/seasons';
import { historicTeamColor } from '@/utils/historicTeamColors';
import { TABLE_CONTAINER_CLASS } from '@/utils/styles';
import { ChevronDown, Crown } from 'lucide-react';
import { useMemo, useState } from 'react';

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
                onClick={onToggle}
                aria-expanded={isOpen}
                className='grid w-full grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-900/40 sm:grid-cols-[4rem_1.3fr_1fr_auto]'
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

                <span className='hidden min-w-0 text-xs text-zinc-400 sm:block'>
                    {champion.team ? (
                        <span className='flex items-center gap-1.5 truncate'>
                            <TeamDot team={champion.team.name} />
                            {champion.team.name}
                        </span>
                    ) : (
                        <span className='text-zinc-600'>No constructors’ title</span>
                    )}
                </span>

                <span className='flex items-center gap-2'>
                    <span className='font-mono text-xs text-zinc-400'>
                        {champion.driver.points} pts
                    </span>
                    <ChevronDown
                        className={`h-4 w-4 text-zinc-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                </span>
            </button>

            {isOpen && <SeasonDetail season={champion.season} provisional={champion.provisional} />}
        </div>
    );
}

export default function SeasonsPage() {
    usePageTitle('Seasons');
    const { data, isPending, isError } = useSeasonChampions();
    const [decade, setDecade] = useState<number | null>(null);
    const [openSeason, setOpenSeason] = useState<number | null>(null);

    const decades = useMemo(
        () => [...new Set((data ?? []).map((c) => Math.floor(c.season / 10) * 10))],
        [data]
    );

    const visible = useMemo(
        () =>
            (data ?? []).filter(
                (c) => decade === null || Math.floor(c.season / 10) * 10 === decade
            ),
        [data, decade]
    );

    return (
        <AppLayout>
            <div className='space-y-6'>
                <div className='relative pl-4 before:absolute before:left-0 before:top-1 before:bottom-1 before:w-1 before:bg-amber-400 before:rounded-full'>
                    <h1 className='text-2xl font-black uppercase tracking-tight text-white'>
                        Seasons
                    </h1>
                    <p className='mt-0.5 text-xs text-zinc-400'>
                        World champions since 1950. Open a season for its final standings.
                    </p>
                </div>

                {isPending && (
                    <div className='h-96 animate-pulse rounded-xl border border-zinc-800/50 bg-zinc-900/40' />
                )}

                {isError && (
                    <p className='text-sm text-zinc-400'>
                        Season history is unavailable right now. Please try again shortly.
                    </p>
                )}

                {data && (
                    <>
                        <div className='flex flex-wrap gap-1.5'>
                            {[null, ...decades].map((d) => (
                                <button
                                    key={d ?? 'all'}
                                    onClick={() => setDecade(d)}
                                    aria-pressed={decade === d}
                                    className={`min-h-9 rounded-lg border px-3 text-xs font-bold transition-colors ${
                                        decade === d
                                            ? 'border-zinc-700 bg-zinc-800 text-zinc-100'
                                            : 'border-zinc-800 text-zinc-400 hover:bg-zinc-900/50 hover:text-zinc-200'
                                    }`}
                                >
                                    {d === null ? 'All' : `${d}s`}
                                </button>
                            ))}
                        </div>

                        <div className={TABLE_CONTAINER_CLASS}>
                            <div className='hidden grid-cols-[4rem_1.3fr_1fr_auto] gap-3 border-b border-zinc-900 bg-zinc-900/20 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500 sm:grid'>
                                <span>Year</span>
                                <span>Drivers’ champion</span>
                                <span>Constructors’ champion</span>
                                <span className='w-20 text-right'>Points</span>
                            </div>
                            {visible.map((champion) => (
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
                    </>
                )}
            </div>
        </AppLayout>
    );
}
