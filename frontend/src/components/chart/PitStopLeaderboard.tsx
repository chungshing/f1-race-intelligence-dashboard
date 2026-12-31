'use client';

import { suspensionVisits } from '@/utils/raceControl';
import React from 'react';
import { TABLE_CONTAINER_CLASS } from '@/utils/styles';
import { buildPitStopLeaderboard } from '@/utils/performace';
import { PitStop, RaceControlEvent } from '@/types/results';
import { Timer } from 'lucide-react';

interface Props {
    raceControl?: RaceControlEvent[] | null;
    pitStops: PitStop[];
    lookup: Record<number, { name: string; team: string; teamColor: string }>;
}

export function PitStopLeaderboard({ pitStops, lookup, raceControl }: Props) {
    const [metric, setMetric] = React.useState<'stationary' | 'lane'>('stationary');
    const holds = suspensionVisits(pitStops, raceControl ?? []);
    const ordinary = pitStops.filter(p => !holds.has(p));
    const rows = buildPitStopLeaderboard(ordinary, metric);

    const bestOverall = rows[0]?.bestStop;

    return (
        <div className={`${TABLE_CONTAINER_CLASS} flex flex-col`}>
            <div className='p-4 pl-5 border-b border-zinc-900 bg-zinc-900/20 flex items-center justify-between'>
                <div className='flex items-center gap-2'>
                    <Timer className='w-4 h-4 text-zinc-400' />
                    <h3 className='text-xs font-bold text-zinc-400 uppercase tracking-widest'>
                        Pit Stop Leaderboard
                    </h3>
                    <select className='bg-zinc-900 text-xs' aria-label='Pit timing metric' value={metric}
                        onChange={e => setMetric(e.target.value === 'lane' ? 'lane' : 'stationary')}>
                        <option value='stationary'>Stationary</option>
                        <option value='lane'>Pit lane</option>
                    </select>
                </div>
                <span className='text-[10px] text-zinc-400 font-medium uppercase tracking-wider'>
                    Best recorded time
                </span>
            </div>

            <p className='px-4 py-2 text-xs text-zinc-400'>
                Missing {metric} times excluded ({ordinary.length - rows.reduce((sum, row) => sum + row.totalStops, 0)} visits)
                {holds.size > 0 && ` · ${holds.size} red flag holds excluded`}
            </p>
            <div className='overflow-x-auto overflow-y-auto max-h-83.5 xl:max-h-none xl:flex-1 xl:min-h-0 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent'>
                <table className='w-full text-xs'>
                    <thead>
                        <tr className='border-b border-zinc-900'>
                            <th className='text-left py-2.5 px-4 text-[10px] font-bold text-zinc-400 uppercase tracking-wider w-8'>
                                P
                            </th>
                            <th className='text-left py-2.5 px-4 text-[10px] font-bold text-zinc-400 uppercase tracking-wider'>
                                Driver
                            </th>
                            <th className='text-right py-2.5 px-4 text-[10px] font-bold text-zinc-400 uppercase tracking-wider'>
                                Best
                            </th>
                            <th className='text-right py-2.5 px-4 text-[10px] font-bold text-zinc-400 uppercase tracking-wider'>
                                Avg
                            </th>
                            <th className='text-right py-2.5 px-4 text-[10px] font-bold text-zinc-400 uppercase tracking-wider'>
                                Stops
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(({ driverNumber, bestStop, avgStop, totalStops }, idx) => {
                            const driver = lookup[driverNumber];
                            const isFastest = bestStop === bestOverall;

                            return (
                                <tr
                                    key={driverNumber}
                                    className='border-b border-zinc-900/50 hover:bg-zinc-900/30 transition-colors'
                                >
                                    <td className='py-2.5 px-4 text-zinc-400 font-mono text-[10px]'>
                                        {idx + 1}
                                    </td>
                                    <td className='py-2.5 px-4'>
                                        <div className='flex items-center gap-2'>
                                            <span
                                                className='w-1 h-3.5 rounded-sm shrink-0'
                                                style={{
                                                    backgroundColor: driver?.teamColor ?? '#52525b',
                                                }}
                                            />
                                            <span className='font-bold text-zinc-200'>
                                                {driver?.name ?? `#${driverNumber}`}
                                            </span>
                                        </div>
                                    </td>
                                    <td
                                        className={`py-2.5 px-4 text-right font-mono font-bold ${isFastest ? 'text-purple-400' : 'text-zinc-400'}`}
                                    >
                                        {bestStop.toFixed(2)}s
                                    </td>
                                    <td className='py-2.5 px-4 text-right font-mono text-zinc-400'>
                                        {avgStop.toFixed(2)}s
                                    </td>
                                    <td className='py-2.5 px-4 text-right font-mono text-zinc-400'>
                                        {totalStops}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
