'use client';

import { CareerComparison } from '@/components/dashboard/CareerComparison';
import { ComparisonPointsChart } from '@/components/dashboard/ComparisonPointsChart';
import AppLayout from '@/components/layout/AppLayout';
import { useDriverComparison } from '@/hooks/useDriverComparison';
import { usePageTitle } from '@/hooks/usePageTitle';
import { PositionStatus } from '@/lib/driverComparison';
import { formatHexColor } from '@/utils/sessions';
import { getPositionColor, TABLE_CONTAINER_CLASS, TABLE_THEAD_CLASS } from '@/utils/styles';
import NextImage from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { SeasonDataStatus } from '@/components/ui/SeasonDataStatus';
import { SeasonSelector } from '@/components/ui/SeasonSelector';
import { PageHeading } from '@/components/ui/PageHeading';

function formatPosition(position: number | null, status: PositionStatus | null): string {
    if (status) return status;
    if (position === null) return '—';
    return `P${position}`;
}

function positionClass(position: number | null, status: PositionStatus | null): string {
    if (status === 'DSQ') return 'text-red-500';
    if (status === 'DNF') return 'text-zinc-400';
    if (status === 'DNS') return 'text-amber-500';
    if (position === null) return 'text-zinc-500';
    return getPositionColor(position);
}

function DriverPickerRow({
    label,
    drivers,
    selected,
    otherSelected,
    onSelect,
}: {
    label: string;
    drivers: { driverNumber: number; driverName: string; teamName: string; teamColor: string }[];
    selected: number | null;
    otherSelected: number | null;
    onSelect: (num: number) => void;
}) {
    return (
        <div role='group' aria-label={label}>
            <h4 className='text-[10px] font-bold text-zinc-400 tracking-widest uppercase mb-2'>
                {label}
            </h4>
            <div className='flex flex-wrap gap-1.5'>
                {drivers.map((d) => {
                    const isSelected = selected === d.driverNumber;
                    const isDisabled = otherSelected === d.driverNumber;
                    return (
                        <button
                            key={d.driverNumber}
                            type='button'
                            disabled={isDisabled}
                            aria-pressed={isSelected}
                            onClick={() => onSelect(d.driverNumber)}
                            className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                                isSelected
                                    ? 'bg-zinc-800 text-zinc-100 font-bold border-zinc-700'
                                    : isDisabled
                                      ? 'text-zinc-700 border-zinc-900 cursor-not-allowed'
                                      : 'text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:bg-zinc-900/50'
                            }`}
                        >
                            <span
                                className='w-1.5 h-1.5 rounded-full shrink-0'
                                style={{ backgroundColor: formatHexColor(d.teamColor) }}
                            />
                            {d.driverName}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export default function DriverComparePage() {
    usePageTitle('Compare Drivers');
    const [driverA, setDriverA] = useState<number | null>(null);
    const [driverB, setDriverB] = useState<number | null>(null);
    const { data: comparison, allDrivers, loading, season, selectSeason, error } = useDriverComparison(driverA, driverB);

    return (
        <AppLayout>
            <div className='space-y-6'>
                <PageHeading actions={<SeasonSelector season={season} onChange={selectSeason} />} eyebrow='Head to head' title={`${season} Driver Comparison`} description='Choose two drivers to compare career totals, points and race results.' />

                {loading ? (
                    <div className='h-24 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
                ) : allDrivers.length === 0 ? (
                    <SeasonDataStatus year={season} error={Boolean(error)} />
                ) : (
                    <div className='grid grid-cols-1 sm:grid-cols-2 gap-6'>
                        <DriverPickerRow
                            label='Driver A'
                            drivers={allDrivers}
                            selected={driverA}
                            otherSelected={driverB}
                            onSelect={setDriverA}
                        />
                        <DriverPickerRow
                            label='Driver B'
                            drivers={allDrivers}
                            selected={driverB}
                            otherSelected={driverA}
                            onSelect={setDriverB}
                        />
                    </div>
                )}

                {!comparison && driverA !== null && driverB !== null && (
                    <p className='text-sm text-zinc-500'>
                        No shared race data between these drivers.
                    </p>
                )}

                {comparison && (
                    <div className={TABLE_CONTAINER_CLASS}>
                        <div className='flex items-center justify-center gap-7 py-5 border-b border-zinc-900'>
                            <div className='text-center'>
                                {comparison.driverA.headshotUrl && (
                                    <div
                                        className='relative w-12 h-12 rounded-full overflow-hidden bg-zinc-800 mx-auto mb-2'
                                        style={{
                                            border: `2px solid ${formatHexColor(comparison.driverA.teamColor)}`,
                                        }}
                                    >
                                        <NextImage
                                            src={comparison.driverA.headshotUrl}
                                            alt={comparison.driverA.driverName}
                                            fill
                                            sizes='48px'
                                            className='object-cover'
                                        />
                                    </div>
                                )}
                                <Link
                                    href={`/drivers/${comparison.driverA.driverNumber}`}
                                    className='text-sm font-bold text-zinc-100 hover:text-red-400 transition-colors'
                                >
                                    {comparison.driverA.driverName}
                                </Link>
                                <p className='text-[10px] text-zinc-500'>
                                    {comparison.driverA.teamName}
                                </p>
                            </div>
                            <div className='text-center'>
                                <h2 className='text-3xl font-mono font-bold text-zinc-100'>
                                    {comparison.driverAWins}–{comparison.driverBWins}
                                </h2>
                                <p className='text-[10px] text-zinc-500 uppercase tracking-wider'>
                                    {comparison.roundsCompared} rounds
                                </p>
                                {comparison.sprintRoundsCompared > 0 && (
                                    <div className='mt-2 pt-2 border-t border-zinc-900'>
                                        <p className='text-sm font-mono font-bold text-amber-400'>
                                            {comparison.driverASprintWins}–
                                            {comparison.driverBSprintWins}
                                        </p>
                                        <p className='text-[9px] text-zinc-500 uppercase tracking-wider'>
                                            Sprint ({comparison.sprintRoundsCompared})
                                        </p>
                                    </div>
                                )}
                            </div>
                            <div className='text-center'>
                                {comparison.driverB.headshotUrl && (
                                    <div
                                        className='relative w-12 h-12 rounded-full overflow-hidden bg-zinc-800 mx-auto mb-2'
                                        style={{
                                            border: `2px solid ${formatHexColor(comparison.driverB.teamColor)}`,
                                        }}
                                    >
                                        <NextImage
                                            src={comparison.driverB.headshotUrl}
                                            alt={comparison.driverB.driverName}
                                            fill
                                            sizes='48px'
                                            className='object-cover'
                                        />
                                    </div>
                                )}
                                <Link
                                    href={`/drivers/${comparison.driverB.driverNumber}`}
                                    className='text-sm font-bold text-zinc-100 hover:text-red-400 transition-colors'
                                >
                                    {comparison.driverB.driverName}
                                </Link>
                                <p className='text-[10px] text-zinc-500'>
                                    {comparison.driverB.teamName}
                                </p>
                            </div>
                        </div>

                        <CareerComparison
                            driverAName={comparison.driverA.driverName}
                            driverBName={comparison.driverB.driverName}
                        />

                        <div className='p-4 border-b border-zinc-900'>
                            <div className='flex items-center justify-between mb-2'>
                                <h3 className='text-[10px] font-bold text-zinc-400 tracking-widest uppercase'>
                                    Cumulative Points
                                </h3>
                                <div className='flex items-center gap-4 text-[11px] text-zinc-400'>
                                    <span className='flex items-center gap-1.5'>
                                        <span
                                            className='w-2 h-2 rounded-sm'
                                            style={{
                                                backgroundColor: formatHexColor(
                                                    comparison.driverA.teamColor
                                                ),
                                            }}
                                        />
                                        {comparison.driverA.driverName.split(' ').pop()}{' '}
                                        {comparison.driverATotalPoints}
                                    </span>
                                    <span className='flex items-center gap-1.5'>
                                        <span
                                            className='w-2 h-2 rounded-sm'
                                            style={{
                                                backgroundColor: formatHexColor(
                                                    comparison.driverB.teamColor
                                                ),
                                            }}
                                        />
                                        {comparison.driverB.driverName.split(' ').pop()}{' '}
                                        {comparison.driverBTotalPoints}
                                    </span>
                                </div>
                            </div>
                            <ComparisonPointsChart
                                rounds={comparison.rounds}
                                driverAName={comparison.driverA.driverName}
                                driverBName={comparison.driverB.driverName}
                                driverAColor={comparison.driverA.teamColor}
                                driverBColor={comparison.driverB.teamColor}
                            />
                        </div>

                        <div
                            className='overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ff514a]'
                            role='region'
                            aria-label='Driver comparison race results'
                            tabIndex={0}
                        >
                            <table className='w-full min-w-[620px] border-collapse text-left text-sm'>
                                <thead>
                                    <tr className={TABLE_THEAD_CLASS}>
                                        <th className='w-16 p-3 text-center'>Rd</th>
                                        <th className='p-3'>Race</th>
                                        <th className='w-28 p-3 text-center'>
                                            {comparison.driverA.driverName.split(' ').pop()}
                                        </th>
                                        <th className='w-28 p-3 text-center'>
                                            {comparison.driverB.driverName.split(' ').pop()}
                                        </th>
                                        <th className='w-28 p-3 text-right'>Gap</th>
                                    </tr>
                                </thead>
                                <tbody className='divide-y divide-zinc-800/50'>
                                {comparison.rounds.map((r) => {
                                    const aHasSprint =
                                        r.driverASprintPosition !== null ||
                                        r.driverASprintStatus !== null;
                                    const bHasSprint =
                                        r.driverBSprintPosition !== null ||
                                        r.driverBSprintStatus !== null;

                                    return (
                                        <tr
                                            key={r.meetingKey}
                                            className='hover:bg-zinc-800/20 transition-colors'
                                        >
                                            <td className='p-3 text-center font-mono text-zinc-500'>
                                                {r.round}
                                            </td>
                                            <td className='p-3 text-zinc-200'>
                                                <Link
                                                    href={`/races/${r.meetingKey}`}
                                                    className='hover:text-red-400 transition-colors'
                                                >
                                                    {r.country}
                                                </Link>
                                            </td>
                                            <td className='p-3 text-center'>
                                                <span
                                                    className={`font-bold ${positionClass(r.driverAPosition, r.driverAStatus)}`}
                                                >
                                                    {formatPosition(
                                                        r.driverAPosition,
                                                        r.driverAStatus
                                                    )}
                                                </span>
                                                {aHasSprint && (
                                                    <span
                                                        className={`block text-[10px] font-normal mt-0.5 ${positionClass(
                                                            r.driverASprintPosition,
                                                            r.driverASprintStatus
                                                        )}`}
                                                    >
                                                        Sprint{' '}
                                                        {formatPosition(
                                                            r.driverASprintPosition,
                                                            r.driverASprintStatus
                                                        )}
                                                    </span>
                                                )}
                                            </td>
                                            <td className='p-3 text-center'>
                                                <span
                                                    className={`font-bold ${positionClass(r.driverBPosition, r.driverBStatus)}`}
                                                >
                                                    {formatPosition(
                                                        r.driverBPosition,
                                                        r.driverBStatus
                                                    )}
                                                </span>
                                                {bHasSprint && (
                                                    <span
                                                        className={`block text-[10px] font-normal mt-0.5 ${positionClass(
                                                            r.driverBSprintPosition,
                                                            r.driverBSprintStatus
                                                        )}`}
                                                    >
                                                        Sprint{' '}
                                                        {formatPosition(
                                                            r.driverBSprintPosition,
                                                            r.driverBSprintStatus
                                                        )}
                                                    </span>
                                                )}
                                            </td>
                                            <td className='p-3 text-right font-mono'>
                                                {r.pointsLeader === null ? (
                                                    <span className='text-zinc-500'>—</span>
                                                ) : (
                                                    <span
                                                        className={
                                                            r.pointsLeader === 'A'
                                                                ? 'text-emerald-400'
                                                                : 'text-amber-400'
                                                        }
                                                    >
                                                        +{r.pointsGap}{' '}
                                                        {r.pointsLeader === 'A'
                                                            ? comparison.driverA.driverName
                                                                  .split(' ')
                                                                  .pop()
                                                            : comparison.driverB.driverName
                                                                  .split(' ')
                                                                  .pop()}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
