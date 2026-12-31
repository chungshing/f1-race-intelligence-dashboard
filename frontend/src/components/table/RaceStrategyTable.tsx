'use client';

import { conflicts } from '@/utils/stintChecks';
import { DriverResult, PitStop, RaceControlEvent, Stint } from '@/types/results';
import { getSafetyCarWindows } from '@/utils/raceControl';
import { TABLE_CONTAINER_CLASS } from '@/utils/styles';
import { ArrowRight, ChevronDown, Fuel, History, ShieldAlert, Timer } from 'lucide-react';
import { useMemo, useState } from 'react';

interface Props {
    pitStops: PitStop[];
    laps: { driver_number: number; lap_number: number; is_pit_out_lap: boolean }[];
    stints: Stint[];
    results: DriverResult[];
    lookup: Record<number, { name: string; team: string; teamColor: string }>;
    raceControl?: RaceControlEvent[] | null;
}

const getCompoundStyles = (compound: string) => {
    const c = compound?.toUpperCase() || '';
    if (c.includes('SOFT')) return 'bg-red-600/10 text-red-500 border-red-500/30';
    if (c.includes('MEDIUM')) return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/30';
    if (c.includes('HARD')) return 'bg-zinc-100/10 text-zinc-300 border-zinc-500/30';
    if (c.includes('INTERMEDIATE')) return 'bg-green-600/10 text-green-500 border-green-500/30';
    if (c.includes('WET')) return 'bg-blue-600/10 text-blue-500 border-blue-500/30';
    return 'bg-zinc-800 text-zinc-400 border-zinc-700';
};

export const RaceStrategyTable = ({ laps, pitStops, stints, results, lookup, raceControl }: Props) => {
    const safetyCarWindows = useMemo(() => getSafetyCarWindows(raceControl ?? []), [raceControl]);
    const [expanded, setExpanded] = useState<Set<number>>(new Set());

    const driverNumbers = Array.from(new Set(stints.map((s) => s.driver_number)));

    const allExpanded = driverNumbers.length > 0 && driverNumbers.every((n) => expanded.has(n));

    const toggleExpanded = (driverNum: number) => {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(driverNum)) next.delete(driverNum);
            else next.add(driverNum);
            return next;
        });
    };

    const toggleAll = () => {
        setExpanded(allExpanded ? new Set() : new Set(driverNumbers));
    };

    const driversStrategy = driverNumbers
        .map((driverNum) => {
            const info = lookup[driverNum] ?? {
                name: `Driver ${driverNum}`,
                team: 'Unknown',
                teamColor: '#3f3f46',
            };

            const match = results.find((r) => r.driverNumber === driverNum);

            let statusLabel = match?.position?.toString() || 'NC';
            if (match?.dnf) statusLabel = 'DNF';
            if (match?.dns) statusLabel = 'DNS';
            if (match?.dsq) statusLabel = 'DSQ';

            let sortWeight = match?.position ?? 900;
            if (match?.dnf) sortWeight = 910;
            if (match?.dsq) sortWeight = 920;
            if (match?.dns) sortWeight = 930;

            const driverStints = stints
                .filter((s) => s.driver_number === driverNum)
                .sort((a, b) => a.stint_number - b.stint_number);

            const driverPits = pitStops
                .filter((p) => p.driver_number === driverNum)
                .sort((a, b) => a.lap_number - b.lap_number);

            return {
                driverNum,
                info,
                statusLabel,
                sortWeight,
                stints: driverStints,
                pits: driverPits,
            };
        })
        .sort((a, b) => a.sortWeight - b.sortWeight);

    return (
        <div className={TABLE_CONTAINER_CLASS}>
            <div className='p-4 pl-5 border-b border-zinc-900 bg-zinc-900/20 flex items-center justify-between'>
                <div className='flex items-center gap-2'>
                    <History className='w-4 h-4 text-zinc-400' />
                    <h3 className='text-xs font-bold text-zinc-400 uppercase tracking-widest'>
                        Tire & Pit Strategies
                    </h3>
                </div>
                <div className='flex items-center gap-3'>
                    {safetyCarWindows.length > 0 && (
                        <div className='flex items-center gap-1.5 text-[10px] font-bold text-yellow-400 uppercase tracking-wider'>
                            <ShieldAlert className='w-3.5 h-3.5' />
                            Neutralisations:{' '}
                            {safetyCarWindows.map((w) => `${w.kind} L${w.startLap}–${w.endLap}`).join(', ')}
                        </div>
                    )}
                    {driverNumbers.length > 0 && (
                        <button
                            onClick={toggleAll}
                            className='text-[10px] font-bold text-zinc-400 hover:text-zinc-200 uppercase tracking-wider transition-colors'
                        >
                            {allExpanded ? 'Collapse All' : 'Expand All'}
                        </button>
                    )}
                </div>
            </div>

            <div className='divide-y divide-zinc-900'>
                {driverNumbers.length === 0 && (
                    <p className='text-xs text-zinc-500 p-5 text-center'>
                        No stint data recorded for this session.
                    </p>
                )}

                {driversStrategy.map(
                    ({ driverNum, info, statusLabel, stints: driverStints, pits }) => {
                        const isExpanded = expanded.has(driverNum);

                        return (
                            <div key={driverNum}>
                                {/* Collapsed summary row */}
                                <button
                                    onClick={() => toggleExpanded(driverNum)}
                                    className={`w-full grid items-center gap-3.5 p-3 pl-4 hover:bg-zinc-900/30 transition-colors text-left ${
                                        isExpanded ? 'bg-zinc-900/20' : ''
                                    }`}
                                    style={{
                                        borderLeft: `3px solid ${info.teamColor}`,
                                        gridTemplateColumns: '28px 144px 1fr 64px 16px',
                                    }}
                                >
                                    <span
                                        className={`font-mono font-bold text-xs ${
                                            ['DNF', 'DNS', 'DSQ'].includes(statusLabel)
                                                ? 'text-red-400/90'
                                                : 'text-zinc-300'
                                        }`}
                                    >
                                        {statusLabel}
                                    </span>

                                    <div className='min-w-0'>
                                        <p className='font-bold text-zinc-200 text-xs truncate'>
                                            {info.name}
                                        </p>
                                        <p className='text-[10px] text-zinc-500 truncate'>
                                            {info.team}
                                        </p>
                                    </div>

                                    <div className='flex items-center gap-1.5 min-w-0 overflow-hidden flex-wrap'>
                                        {driverStints.map((stint) => {
                                            const matchingPit = pits.find(p => p.lap_number === stint.lap_end);
                                            const pitUnderSC =
                                                matchingPit &&
                                                safetyCarWindows.find(w => matchingPit.lap_number >= w.startLap &&
                                                    matchingPit.lap_number <= w.endLap);

                                            return (
                                                <span
                                                    key={stint.stint_number}
                                                    className='flex items-center gap-1.5'
                                                >
                                                    <span
                                                        className={`text-[10px] font-black px-1.5 py-0.5 rounded border uppercase shrink-0 ${getCompoundStyles(
                                                            conflicts(stint, pits) ? '' : stint.compound
                                                        )}`}
                                                    >
                                                        {conflicts(stint, pits) ? '?' : stint.compound?.charAt(0) || '?'}
                                                    </span>
                                                    {matchingPit && (
                                                        <>
                                                            <ArrowRight className='w-3 h-3 text-zinc-700 shrink-0' />
                                                            <span
                                                                className={`text-[10px] font-bold shrink-0 ${
                                                                    pitUnderSC
                                                                        ? 'text-yellow-400'
                                                                        : 'text-zinc-500'
                                                                }`}
                                                            >
                                                                L{matchingPit.lap_number}
                                                                {pitUnderSC ? ` (${pitUnderSC.kind})` : ''}
                                                            </span>
                                                            <ArrowRight className='w-3 h-3 text-zinc-700 shrink-0' />
                                                        </>
                                                    )}
                                                </span>
                                            );
                                        })}
                                    </div>

                                    <span className='text-[11px] text-zinc-400 text-right'>
                                        {pits.length} stop{pits.length !== 1 ? 's' : ''}
                                    </span>

                                    <ChevronDown
                                        className={`w-4 h-4 text-zinc-500 transition-transform ${
                                            isExpanded ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>

                                {/* Expanded detail */}
                                {isExpanded && (
                                    <div className='flex flex-wrap items-center gap-y-4 gap-x-2 px-4 pb-4 pl-17'>
                                        {driverStints.some(s => conflicts(s, pits)) && (
                                            <div className='w-full text-xs space-y-1'>
                                                <p className='text-amber-400'>Reported stint ranges conflict with pit visits. Tyres marked ? are unverified.</p>
                                                <p>Pit-out laps · {laps.filter(l => l.driver_number === driverNum && l.is_pit_out_lap)
                                                    .map(l => l.lap_number).join(', ') || 'Unavailable'}</p>
                                                {pits.map(p => <p key={p.date} className='font-mono text-zinc-300'>
                                                    L{p.lap_number} · Stationary {p.stop_duration != null && p.stop_duration > 0 ? p.stop_duration.toFixed(2) + 's' : '—'}
                                                    {' · '}Lane {p.lane_duration > 0 ? p.lane_duration.toFixed(2) + 's' : '—'}
                                                </p>)}
                                            </div>
                                        )}
                                        {driverStints.map((stint, idx) => {
                                            const matchingPit = pits.find(p => p.lap_number === stint.lap_end);
                                            const hasNextStint = idx < driverStints.length - 1;
                                            const totalLaps = stint.lap_end - stint.lap_start + 1;
                                            const pitUnderSC =
                                                matchingPit &&
                                                safetyCarWindows.find(w => matchingPit.lap_number >= w.startLap &&
                                                    matchingPit.lap_number <= w.endLap);

                                            return (
                                                <div
                                                    key={stint.stint_number}
                                                    className='flex items-center gap-2'
                                                >
                                                    <div className='flex items-center bg-zinc-900/40 border border-zinc-700/60 rounded-lg p-2 h-11.5 w-40 shrink-0 shadow-sm justify-between'>
                                                        <div className='flex items-center min-w-0 overflow-hidden'>
                                                            <span
                                                                className={`text-[9px] font-black px-1.5 py-0.5 rounded border tracking-wider mr-2 uppercase shrink-0 ${getCompoundStyles(
                                                                    conflicts(stint, pits) ? '' : stint.compound
                                                                )}`}
                                                            >
                                                                {conflicts(stint, pits) ? '?' : stint.compound?.charAt(0) || '?'}
                                                            </span>
                                                            <div className='text-xs font-mono whitespace-nowrap truncate text-zinc-300 font-bold'>
                                                                Laps {stint.lap_start}–
                                                                {stint.lap_end}
                                                            </div>
                                                        </div>
                                                        <span className='text-zinc-400 font-mono text-[10px] shrink-0 ml-1'>
                                                            {totalLaps}L
                                                        </span>
                                                    </div>

                                                    {matchingPit && (
                                                        <div className='flex items-center gap-2 h-11.5 shrink-0'>
                                                            <ArrowRight className='w-4 h-4 text-zinc-400 stroke-[2.5]' />

                                                            <div
                                                                className={`flex flex-col rounded-lg w-25 h-full justify-between py-1.5 px-2 shadow-sm border ${
                                                                    pitUnderSC
                                                                        ? 'bg-yellow-500/5 border-yellow-500/30'
                                                                        : 'bg-zinc-950/70 border-zinc-700/60'
                                                                }`}
                                                            >
                                                                <span
                                                                    className={`text-[8px] font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 ${
                                                                        pitUnderSC
                                                                            ? 'text-yellow-400'
                                                                            : 'text-red-400/90'
                                                                    }`}
                                                                >
                                                                    {pitUnderSC ? (
                                                                        <ShieldAlert className='w-2.5 h-2.5 text-yellow-400' />
                                                                    ) : (
                                                                        <Fuel className='w-2.5 h-2.5 text-red-500' />
                                                                    )}
                                                                    Lap {matchingPit.lap_number} Pit
                                                                </span>

                                                                <div className='space-y-0.5 font-mono text-[9px] w-full leading-none'>
                                                                    <div className='flex justify-between items-center text-zinc-400'>
                                                                        <span className='flex items-center gap-0.5'>
                                                                            <Timer className='w-2 h-2 text-zinc-400' />{' '}
                                                                            Stop:
                                                                        </span>
                                                                        <span className='font-bold text-zinc-200 tabular-nums'>
                                                                            {matchingPit.stop_duration
                                                                                ? `${matchingPit.stop_duration.toFixed(2)}s`
                                                                                : '—'}
                                                                        </span>
                                                                    </div>
                                                                    <div className='flex justify-between items-center text-zinc-400'>
                                                                        <span className='flex items-center gap-0.5'>
                                                                            <Timer className='w-2 h-2 text-zinc-400' />{' '}
                                                                            Lane:
                                                                        </span>
                                                                        <span className='font-bold text-zinc-300 tabular-nums'>
                                                                            {matchingPit.lane_duration
                                                                                ? `${matchingPit.lane_duration.toFixed(2)}s`
                                                                                : '—'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {hasNextStint && (
                                                                <ArrowRight className='w-4 h-4 text-zinc-400 stroke-[2.5]' />
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    }
                )}
            </div>
        </div>
    );
};
