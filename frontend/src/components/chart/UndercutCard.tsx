'use client';

import { Card, CardBody, CardHeader, CardMeta } from '@/components/ui/Card';
import { useSessionLaps } from '@/hooks/useSessionLaps';
import { DriverResult, PitStop, RaceControlEvent, Stint } from '@/types/results';
import { buildReplay } from '@/utils/replay';
import { formatHexColor } from '@/utils/sessions';
import {
    BattleOutcome,
    findStopBattles,
    MAX_GAP_SECONDS,
    MAX_LAPS_BETWEEN_STOPS,
    StopBattle,
} from '@/utils/undercuts';
import { Swords } from 'lucide-react';
import { useMemo, useState } from 'react';

interface Lookup {
    name: string;
    team: string;
    teamColor: string;
}

interface Props {
    sessionKey: number;
    driversList: DriverResult[];
    grid: { driverNumber: number; position: number | null }[];
    stints?: Stint[] | null;
    pitStops?: PitStop[] | null;
    raceControl?: RaceControlEvent[] | null;
    lookup: Record<number, Lookup>;
}

const OUTCOME: Record<BattleOutcome, { label: string; className: string }> = {
    undercut: {
        label: 'Undercut',
        className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
    },
    overcut: {
        label: 'Overcut',
        className: 'border-sky-500/30 bg-sky-500/10 text-sky-400',
    },
    held: {
        label: 'Held',
        className: 'border-zinc-700 bg-zinc-800/60 text-zinc-400',
    },
};

const lastName = (name: string) => name.split(' ').pop() ?? name;

export function UndercutCard({
    sessionKey,
    driversList,
    grid,
    stints,
    pitStops,
    raceControl,
    lookup,
}: Props) {
    const { data: rawLaps, loading } = useSessionLaps(sessionKey);
    const [showAll, setShowAll] = useState(false);

    const battles = useMemo(() => {
        const retired = new Set(
            driversList.filter((d) => d.dnf || d.dns || d.dsq).map((d) => d.driverNumber)
        );
        const replay = buildReplay(
            rawLaps,
            grid,
            stints ?? [],
            pitStops ?? [],
            raceControl ?? [],
            retired
        );
        return findStopBattles(replay);
    }, [rawLaps, grid, stints, pitStops, raceControl, driversList]);

    if (loading) {
        return (
            <div className='py-12 text-center text-xs font-semibold uppercase tracking-wider text-zinc-400 animate-pulse'>
                Analysing pit stops...
            </div>
        );
    }
    if (rawLaps.length === 0) return null;

    const name = (n: number) => lookup[n]?.name ?? `Driver ${n}`;
    const color = (n: number) => formatHexColor(lookup[n]?.teamColor ?? '#71717a');

    const swaps = battles.filter((b) => b.outcome !== 'held');
    const undercuts = battles.filter((b) => b.outcome === 'undercut').length;
    const overcuts = battles.filter((b) => b.outcome === 'overcut').length;
    const visible = showAll ? battles : swaps;

    const headline = (b: StopBattle) => {
        if (b.outcome === 'undercut') {
            return `${lastName(name(b.first))} jumped ${lastName(name(b.second))}`;
        }
        if (b.outcome === 'overcut') {
            return `${lastName(name(b.second))} jumped ${lastName(name(b.first))}`;
        }
        return `${lastName(name(b.aheadAfter))} stayed ahead`;
    };

    const detail = (b: StopBattle) => {
        const first = lastName(name(b.first));
        const second = lastName(name(b.second));
        const gap = `${b.gapSeconds.toFixed(1)}s`;
        if (b.outcome === 'undercut') {
            return `${first} pitted first on lap ${b.lap}, ${gap} behind ${second}, who stopped on lap ${b.secondLap}.`;
        }
        if (b.outcome === 'overcut') {
            return `${first} pitted first on lap ${b.lap}, ${gap} ahead. ${second} stayed out until lap ${b.secondLap} and came out in front.`;
        }
        return `${first} pitted on lap ${b.lap} and ${second} on lap ${b.secondLap}, ${gap} apart. The order did not change.`;
    };

    return (
        <Card>
            <CardHeader
                icon={Swords}
                title='Undercuts & Overcuts'
                subtitle='Who won places by stopping early or late'
                right={
                    <CardMeta>
                        {undercuts} undercut{undercuts === 1 ? '' : 's'} · {overcuts} overcut
                        {overcuts === 1 ? '' : 's'}
                    </CardMeta>
                }
            />
            <CardBody className='space-y-4'>
                {visible.length === 0 ? (
                    <p className='text-sm text-zinc-400'>
                        {battles.length === 0
                            ? 'No pit-stop fights found under green flags in this race.'
                            : 'No places changed hands because of pit stops in this race.'}
                    </p>
                ) : (
                    <div className='overflow-hidden rounded-lg border border-zinc-800/80'>
                        {visible.map((b) => {
                            const tag = OUTCOME[b.outcome];
                            const winner = b.outcome === 'overcut' ? b.second : b.aheadAfter;
                            return (
                                <div
                                    key={`${b.lap}-${b.first}-${b.second}`}
                                    className='flex items-start gap-3 border-b border-zinc-900 px-3 py-3 last:border-b-0'
                                    style={{ boxShadow: `inset 3px 0 0 ${color(winner)}` }}
                                >
                                    <span className='w-12 shrink-0 pl-1 pt-0.5 font-mono text-xs text-zinc-500'>
                                        L{b.lap}
                                    </span>
                                    <div className='min-w-0 flex-1'>
                                        <p className='text-sm font-bold text-zinc-100'>
                                            {headline(b)}
                                        </p>
                                        <p className='mt-0.5 text-xs leading-relaxed text-zinc-400'>
                                            {detail(b)}
                                        </p>
                                    </div>
                                    <span
                                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tag.className}`}
                                    >
                                        {tag.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}

                {battles.length > swaps.length && (
                    <button
                        onClick={() => setShowAll((v) => !v)}
                        className='min-h-9 rounded-lg border border-zinc-800 px-3 text-xs font-bold text-zinc-300 transition-colors hover:bg-zinc-900/60'
                    >
                        {showAll
                            ? 'Show only changes of position'
                            : `Show all ${battles.length} pit-stop fights`}
                    </button>
                )}
            </CardBody>
            <p className='border-t border-zinc-900 px-4 py-3 text-[10px] leading-relaxed text-zinc-400 sm:px-5'>
                Pairs of neighbouring cars within {MAX_GAP_SECONDS}s of each other that stopped up
                to {MAX_LAPS_BETWEEN_STOPS} laps apart under green flags. Safety car, virtual safety
                car and red flag stops are left out.
            </p>
        </Card>
    );
}
