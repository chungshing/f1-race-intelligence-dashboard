'use client';

import { suspensionVisits } from '@/utils/raceControl';
import { RaceSummaryChips } from '@/components/dashboard/RaceSummaryChips';
import { Card, CardBody, CardHeader, StatTile } from '@/components/ui/Card';
import { useMeetingResults } from '@/hooks/useMeetingResults';
import {
    DriverResult,
    RaceControlEvent,
    RaceResult,
    StartingGridEntry,
    WeatherSnapshot,
} from '@/types/results';
import { parseJsonField } from '@/utils/form';
import {
    buildGridRaceRows,
    findGridRacePairs,
    isGrandPrixSession,
    summarizeGridRace,
} from '@/utils/gridVsRace';
import { buildRaceSummary } from '@/utils/raceSummary';
import { Flag } from 'lucide-react';
import NextImage from 'next/image';
import Link from 'next/link';
import { useMemo } from 'react';

interface Lookup {
    name: string;
    team: string;
    teamColor: string;
    headshotUrl?: string | null;
}

interface Props {
    meetingKey: number;
    country: string;
    lookup: Record<number, Lookup>;
}

function driverInfo(driverNumber: number, lookup: Record<number, Lookup>): Lookup {
    return (
        lookup[driverNumber] ?? {
            name: `Driver ${driverNumber}`,
            team: 'Unknown',
            teamColor: '#3f3f46',
        }
    );
}

export function LastRaceRecap({ meetingKey, country, lookup }: Props) {
    const { data: rows, loading } = useMeetingResults(meetingKey);

    const recap = useMemo(() => {
        const sessions: RaceResult[] = rows.map((r) => ({
            sessionKey: r.session_key,
            meetingKey: r.meeting_key,
            country: r.country,
            sessionName: r.session_name,
            classification: parseJsonField<DriverResult>(r.classification_json),
            pitStops: parseJsonField(r.pit_stops_json),
            stints: parseJsonField(r.stints_json),
            weather: parseJsonField<WeatherSnapshot>(r.weather_json),
            raceControl: parseJsonField<RaceControlEvent>(r.race_control_json),
            startingGrid: parseJsonField<StartingGridEntry>(r.starting_grid_json),
        }));

        const race = sessions.find((s) => isGrandPrixSession(s.sessionName));
        if (!race) return null;

        const podium = race.classification
            .filter((d) => d.position != null && d.position <= 3 && !d.dnf && !d.dns && !d.dsq)
            .sort((a, b) => (a.position ?? 99) - (b.position ?? 99));

        const pair = findGridRacePairs(sessions).find((p) => p.kind === 'race');
        const gainer = pair
            ? summarizeGridRace(buildGridRaceRows(pair.grid, race.classification)).biggestGainer
            : null;

        const holds = suspensionVisits(race.pitStops ?? [], race.raceControl ?? []);
        const stops = (race.pitStops ?? []).filter(p => !holds.has(p));
        const useStopDuration = stops.some((s) => s.stop_duration != null && s.stop_duration > 0);
        let fastestPit: { driverNumber: number; duration: number; lap: number } | null = null;
        for (const stop of stops) {
            const duration = useStopDuration ? stop.stop_duration : stop.lane_duration;
            if (duration != null && duration > 0 && (!fastestPit || duration < fastestPit.duration)) {
                fastestPit = {
                    driverNumber: stop.driver_number,
                    duration,
                    lap: stop.lap_number,
                };
            }
        }

        return {
            podium,
            gainer: gainer && (gainer.delta ?? 0) > 0 ? gainer : null,
            gainerVsQualifying: pair ? !pair.isOfficialGrid : false,
            fastestPit, useStopDuration,
            summary: buildRaceSummary(race.classification, race.raceControl, race.weather),
        };
    }, [rows]);

    if (loading) {
        return (
            <div className='h-52 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
        );
    }

    if (!recap || recap.podium.length === 0) return null;

    // @container: the layout inside follows this card's own width, not the screen's.
    return (
        <Card className='@container'>
            <CardHeader
                icon={Flag}
                title='Last Race'
                right={
                    <Link
                        href={`/races/${meetingKey}`}
                        className='text-[11px] font-bold text-zinc-400 hover:text-zinc-200 transition-colors tracking-tight whitespace-nowrap'
                    >
                        Full Breakdown →
                    </Link>
                }
            />

            <CardBody className='space-y-4'>
                <div className='flex flex-wrap items-center justify-between gap-3'>
                    <h2 className='text-xl font-black text-zinc-100 tracking-tight'>
                        {country} Grand Prix
                    </h2>
                    <RaceSummaryChips summary={recap.summary} />
                </div>

                <div className='grid grid-cols-1 @2xl:grid-cols-3 gap-3'>
                    {recap.podium.map((entry) => {
                        const info = driverInfo(entry.driverNumber, lookup);
                        return (
                            <div
                                key={entry.driverNumber}
                                className='flex items-center gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2.5 min-w-0'
                                style={{ borderLeft: `3px solid ${info.teamColor}` }}
                            >
                                <span className='font-mono text-lg font-black text-zinc-100 tabular-nums'>
                                    P{entry.position}
                                </span>
                                {info.headshotUrl && (
                                    <div className='relative w-10 h-10 rounded-full border border-zinc-700 overflow-hidden bg-zinc-800 shrink-0'>
                                        <NextImage
                                            src={info.headshotUrl}
                                            alt={info.name}
                                            fill
                                            sizes='40px'
                                            className='object-cover'
                                        />
                                    </div>
                                )}
                                <div className='min-w-0'>
                                    <p className='text-sm font-bold text-zinc-100 truncate'>
                                        {info.name}
                                    </p>
                                    <p className='text-[10px] text-zinc-400 truncate'>{info.team}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {(recap.gainer || recap.fastestPit) && (
                    <div className='grid grid-cols-1 @xl:grid-cols-2 gap-3'>
                        {recap.gainer && (
                            <StatTile
                                label={`Biggest gainer${recap.gainerVsQualifying ? ' (vs qualifying)' : ''}`}
                            >
                                <div className='mt-1 flex items-baseline justify-between gap-3'>
                                    <div className='min-w-0'>
                                        <p className='text-sm font-bold text-zinc-100 truncate'>
                                            {driverInfo(recap.gainer.driverNumber, lookup).name}
                                        </p>
                                        <p className='text-[11px] text-zinc-400 font-mono'>
                                            P{recap.gainer.gridPosition ?? '—'} → P
                                            {recap.gainer.finishPosition ?? '—'}
                                        </p>
                                    </div>
                                    <span className='font-mono text-2xl font-black text-emerald-400 tabular-nums'>
                                        +{recap.gainer.delta}
                                    </span>
                                </div>
                            </StatTile>
                        )}

                        {recap.fastestPit && (
                            <StatTile label={recap.useStopDuration ? 'Fastest stationary stop' : 'Fastest pit lane time'}>
                                <div className='mt-1 flex items-baseline justify-between gap-3'>
                                    <div className='min-w-0'>
                                        <p className='text-sm font-bold text-zinc-100 truncate'>
                                            {driverInfo(recap.fastestPit.driverNumber, lookup).name}
                                        </p>
                                        <p className='text-[11px] text-zinc-400 font-mono'>
                                            Lap {recap.fastestPit.lap}
                                        </p>
                                    </div>
                                    <span className='font-mono text-2xl font-black text-zinc-100 tabular-nums'>
                                        {recap.fastestPit.duration.toFixed(2)}s
                                    </span>
                                </div>
                            </StatTile>
                        )}
                    </div>
                )}
            </CardBody>
        </Card>
    );
}
