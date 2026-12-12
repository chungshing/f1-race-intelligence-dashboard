'use client';

import { Card, CardBody, CardHeader, CardMeta } from '@/components/ui/Card';
import { useOvertakes } from '@/hooks/useOvertakes';
import { useSessionLaps } from '@/hooks/useSessionLaps';
import { PitStop, RaceControlEvent } from '@/types/results';
import { analyseOvertakes, type DriverCount, type OvertakeSummary } from '@/utils/overtakes';
import { getSafetyCarWindows } from '@/utils/raceControl';
import { formatHexColor } from '@/utils/sessions';
import { ArrowLeftRight } from 'lucide-react';
import { useMemo } from 'react';

interface Lookup {
    name: string;
    team: string;
    teamColor: string;
}

interface Props {
    sessionKey: number;
    pitStops?: PitStop[] | null;
    raceControl?: RaceControlEvent[] | null;
    lookup: Record<number, Lookup>;
}

const lastName = (name: string) => name.split(' ').pop() ?? name;

function Leaderboard({
    title,
    rows,
    lookup,
}: {
    title: string;
    rows: DriverCount[];
    lookup: Record<number, Lookup>;
}) {
    const max = rows[0]?.count ?? 1;

    return (
        <div>
            <h3 className='mb-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-400'>
                {title}
            </h3>
            <div className='space-y-2'>
                {rows.map((row) => {
                    const who = lookup[row.driverNumber];
                    return (
                        <div key={row.driverNumber}>
                            <div className='mb-1 flex items-center justify-between gap-2 text-xs'>
                                <span className='truncate font-medium text-zinc-200'>
                                    {who?.name ?? `Driver ${row.driverNumber}`}
                                </span>
                                <span className='shrink-0 font-mono font-bold text-zinc-100'>
                                    {row.count}
                                </span>
                            </div>
                            <div className='h-1.5 overflow-hidden rounded-full bg-zinc-800'>
                                <div
                                    className='h-full rounded-full'
                                    style={{
                                        width: `${(row.count / max) * 100}%`,
                                        backgroundColor: formatHexColor(
                                            who?.teamColor ?? '#71717a'
                                        ),
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export function OvertakesView({
    summary,
    lookup,
}: {
    summary: OvertakeSummary;
    lookup: Record<number, Lookup>;
}) {
    const name = (n: number) => lastName(lookup[n]?.name ?? `Driver ${n}`);
    const peak = Math.max(1, ...summary.byLap.map((l) => l.count));
    const lastLap = summary.byLap[summary.byLap.length - 1]?.lap ?? 0;
    const excluded = summary.excludedPit + summary.excludedSafetyCar;

    return (
        <div className='space-y-6'>
            <div className='flex flex-wrap gap-x-5 gap-y-1 text-xs text-zinc-400'>
                <span>
                    <strong className='font-mono text-zinc-100'>{summary.lapOnePasses}</strong> on
                    the first lap
                </span>
                <span>
                    <strong className='font-mono text-zinc-100'>
                        {summary.onTrack.length - summary.lapOnePasses}
                    </strong>{' '}
                    during the rest of the race
                </span>
                {excluded > 0 && (
                    <span>
                        <strong className='font-mono text-zinc-100'>{excluded}</strong> position
                        changes left out (pit stops and safety car)
                    </span>
                )}
            </div>

            <div className='grid grid-cols-1 gap-6 sm:grid-cols-2'>
                <Leaderboard title='Most passes made' rows={summary.topPassers} lookup={lookup} />
                <Leaderboard title='Most often passed' rows={summary.topPassed} lookup={lookup} />
            </div>

            <div>
                <h3 className='mb-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-400'>
                    Passes by lap
                </h3>
                <div className='flex h-24 items-end gap-px rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-2'>
                    {summary.byLap.map((l) => (
                        <div
                            key={l.lap}
                            title={`Lap ${l.lap}: ${l.count} ${l.count === 1 ? 'pass' : 'passes'}`}
                            className='min-w-px flex-1 rounded-t-sm bg-red-500/80'
                            style={{
                                height: l.count === 0 ? '2px' : `${(l.count / peak) * 100}%`,
                                opacity: l.count === 0 ? 0.25 : 1,
                            }}
                        />
                    ))}
                </div>
                <div className='mt-1 flex justify-between px-1 font-mono text-[10px] text-zinc-500'>
                    <span>Lap 1</span>
                    <span>Lap {Math.round(lastLap / 2)}</span>
                    <span>Lap {lastLap}</span>
                </div>
            </div>

            {summary.forTheLead.length > 0 && (
                <div>
                    <h3 className='mb-2.5 text-[10px] font-bold uppercase tracking-widest text-zinc-400'>
                        Passes for the lead
                    </h3>
                    <ul className='overflow-hidden rounded-lg border border-zinc-800/80'>
                        {summary.forTheLead.map((o) => (
                            <li
                                key={`${o.date}-${o.overtakingDriver}`}
                                className='flex items-center gap-3 border-b border-zinc-900 px-3 py-2.5 text-sm last:border-b-0'
                                style={{
                                    boxShadow: `inset 3px 0 0 ${formatHexColor(lookup[o.overtakingDriver]?.teamColor ?? '#71717a')}`,
                                }}
                            >
                                <span className='w-12 shrink-0 pl-1 font-mono text-xs text-zinc-500'>
                                    {o.lap !== null ? `L${o.lap}` : ''}
                                </span>
                                <span className='text-zinc-200'>
                                    <strong className='text-zinc-100'>
                                        {name(o.overtakingDriver)}
                                    </strong>{' '}
                                    passed {name(o.overtakenDriver)} for the lead
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}

export function OvertakesCard({ sessionKey, pitStops, raceControl, lookup }: Props) {
    const { data: raw, isPending, isError } = useOvertakes(sessionKey);
    const { data: laps } = useSessionLaps(sessionKey);

    const summary = useMemo(() => {
        if (!raw) return null;
        return analyseOvertakes(raw, laps, pitStops ?? [], getSafetyCarWindows(raceControl ?? []));
    }, [raw, laps, pitStops, raceControl]);

    if (isPending) {
        return (
            <div className='h-64 animate-pulse rounded-xl border border-zinc-800/50 bg-zinc-900/40' />
        );
    }
    // OpenF1 has no overtake data for some sessions, and the feed is in beta.
    if (isError || !summary) return null;

    return (
        <Card>
            <CardHeader
                icon={ArrowLeftRight}
                title='Overtakes'
                subtitle='Real on-track passes, from OpenF1 position data'
                right={<CardMeta>{summary.onTrack.length} on-track passes</CardMeta>}
            />
            <CardBody>
                {summary.total === 0 ? (
                    <p className='text-sm text-zinc-400'>
                        OpenF1 has no overtake data for this session.
                    </p>
                ) : (
                    <OvertakesView summary={summary} lookup={lookup} />
                )}
            </CardBody>
            <p className='border-t border-zinc-900 px-4 py-3 text-[10px] leading-relaxed text-zinc-400 sm:px-5'>
                OpenF1&apos;s overtake feed is in beta and can be incomplete. It also records
                position changes caused by pit stops, so passes within a lap of either car&apos;s
                stop, and passes under the safety car, are left out.
            </p>
        </Card>
    );
}
