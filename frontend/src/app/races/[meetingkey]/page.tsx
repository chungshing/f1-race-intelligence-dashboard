'use client';

import { conflicts } from '@/utils/stintChecks';
import { LapHeatmapGrid } from '@/components/chart/LapHeatmapGrid';
import { LapPaceChart } from '@/components/chart/LapPaceChart';
import { OvertakesCard } from '@/components/chart/OvertakesCard';
import { PaceConsistencyCard } from '@/components/chart/PaceConsistencyCard';
import { PitStopLeaderboard } from '@/components/chart/PitStopLeaderboard';
import { PositionByLapChart } from '@/components/chart/PositionByLapChart';
import { RaceControlPanel } from '@/components/chart/RaceControlPanel';
import { TyreDegradationCard } from '@/components/chart/TyreDegradationCard';
import { UndercutCard } from '@/components/chart/UndercutCard';
import { WeatherPanel } from '@/components/chart/WeatherPanel';
import { AskAnalystButton } from '@/components/chat/AskAnalystButton';
import { PastWinnersCard } from '@/components/dashboard/PastWinnersCard';
import { RaceSummaryChips } from '@/components/dashboard/RaceSummaryChips';
import AppLayout from '@/components/layout/AppLayout';
import { GridVsRaceUnavailable, GridVsRaceView } from '@/components/table/GridVsRaceView';
import { RaceResultsTable } from '@/components/table/RaceResultsTable';
import { RaceStrategyTable } from '@/components/table/RaceStrategyTable';
import { SectorDurationTable } from '@/components/table/SectorDurationTable';
import { SectorSpeedTable } from '@/components/table/SectorSpeedTable';
import { TabBar } from '@/components/ui/TabBar';
import { useSessionRoster } from '@/hooks/useDashboardSeason';
import { useMeetingResults } from '@/hooks/useMeetingResults';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useRaceWeekends } from '@/hooks/useRaceWeekends';
import { useSessionLaps } from '@/hooks/useSessionLaps';
import {
    DriverResult,
    RaceControlEvent,
    RaceResult,
    StartingGridEntry,
    WeatherSnapshot,
} from '@/types/results';
import { parseJsonField } from '@/utils/form';
import { findGridRacePairs, isGridRaceSession, pickGridRacePair } from '@/utils/gridVsRace';
import { buildRaceSummary } from '@/utils/raceSummary';
import { use, useEffect, useMemo, useRef, useState } from 'react';
import { PageHeading } from '@/components/ui/PageHeading';
import dynamic from 'next/dynamic';

const RaceReplay = dynamic(
    () => import('@/components/chart/RaceReplay').then((module) => module.RaceReplay),
    {
        loading: () => (
            <div
                role='status'
                className='rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-sm text-zinc-400'
            >
                Loading race replay…
            </div>
        ),
    }
);

type ActiveTab = 'classification' | 'strategy' | 'pace' | 'replay' | 'racecontrol' | 'history';

const TABS = [
    {
        key: 'classification' as const,
        label: 'Results',
        requiresLaps: false,
        requiresStints: false,
    },
    {
        key: 'strategy' as const,
        label: 'Race Strategy',
        requiresLaps: false,
        requiresStints: true,
        requiresStrategySession: true,
    },
    { key: 'pace' as const, label: 'Pace', requiresLaps: true, requiresStints: false },
    {
        key: 'replay' as const,
        label: 'Replay',
        requiresLaps: true,
        requiresStints: false,
        requiresGridSession: true,
    },
    {
        key: 'racecontrol' as const,
        label: 'Race Control',
        requiresLaps: false,
        requiresStints: false,
        requiresRaceControl: true,
    },
    {
        key: 'history' as const,
        label: 'History',
        requiresLaps: false,
        requiresStints: false,
        requiresGridSession: true,
    },
];

export default function RacePage({ params }: { params: Promise<{ meetingkey: string }> }) {
    const { meetingkey } = use(params);

    const { data: rows, loading } = useMeetingResults(Number(meetingkey));
    const [now] = useState(Date.now);
    const { data: weekends, loading: calendarLoading } = useRaceWeekends();
    const weekend = weekends.find((w) => w.meetingKey === Number(meetingkey));
    const circuit = weekend?.circuit;

    const results = useMemo<RaceResult[]>(
        () =>
            rows
                .map((r) => ({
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
                }))
                .sort((a, b) => a.sessionKey - b.sessionKey),
        [rows]
    );

    const [activeSessionKey, setActiveSessionKey] = useState<number | null>(null);
    const driverLookup = useSessionRoster(activeSessionKey) ?? {};
    const [activeTab, setActiveTab] = useState<ActiveTab>('classification');
    const initialised = useRef(false);

    const { data: activeSessionLaps } = useSessionLaps(activeSessionKey ?? 0);
    const hasLapData = activeSessionLaps.length > 0;

    // Pick the starting session and tab (from the URL if present) once results arrive
    useEffect(() => {
        if (initialised.current || results.length === 0) return;
        initialised.current = true;

        const search = new URLSearchParams(window.location.search);
        const requestedSession = Number(search.get('session'));
        const requestedTab = TABS.find((t) => t.key === search.get('tab'))?.key;

        const initial =
            results.find((r) => r.sessionKey === requestedSession) ?? results[results.length - 1];

        queueMicrotask(() => {
            setActiveSessionKey(initial.sessionKey);
            if (requestedTab) setActiveTab(requestedTab);
        });
    }, [results]);

    // Keep the URL in sync so refresh and shared links open the same view
    useEffect(() => {
        if (loading || activeSessionKey == null) return;
        window.history.replaceState(null, '', `?session=${activeSessionKey}&tab=${activeTab}`);
    }, [loading, activeSessionKey, activeTab]);

    const activeRace = useMemo(() => {
        return results.find((r) => r.sessionKey === activeSessionKey);
    }, [results, activeSessionKey]);

    const hasStintData = (activeRace?.stints?.length ?? 0) > 0;
    const isStrategySession = ['race', 'sprint', 'sprint race'].includes(
        activeRace?.sessionName?.trim().toLowerCase() ?? ''
    );

    const hasRaceControlData = (activeRace?.raceControl?.length ?? 0) > 0;

    const gridRacePairs = useMemo(() => findGridRacePairs(results), [results]);

    const isGridSession = !!activeRace && isGridRaceSession(activeRace.sessionName);

    const activeGridPair = useMemo(
        () => (activeRace ? pickGridRacePair(gridRacePairs, activeRace.sessionName) : undefined),
        [gridRacePairs, activeRace]
    );

    const visibleTabs = TABS.filter(
        (tab) =>
            (!tab.requiresLaps || hasLapData) &&
            (!tab.requiresStints || hasStintData) &&
            (!tab.requiresStrategySession || isStrategySession) &&
            (!tab.requiresRaceControl || hasRaceControlData) &&
            (!tab.requiresGridSession || isGridSession)
    );

    const countryName = results[0]?.country || 'Race Weekend';
    usePageTitle(countryName);

    if (loading || (!results.length && calendarLoading)) {
        return (
            <AppLayout>
                <div className='flex items-center justify-center min-h-[50vh]'>
                    <div className='flex flex-col items-center gap-3 text-zinc-400'>
                        <div className='w-6 h-6 border-2 border-zinc-700 border-t-red-500 rounded-full animate-spin' />
                        <p className='text-xs font-semibold uppercase tracking-wider animate-pulse'>
                            Loading Weekend Results
                        </p>
                    </div>
                </div>
            </AppLayout>
        );
    }

    if (!results.length && weekend?.sessions.some(s => Date.parse(s.dateEnd || s.dateStart) > now)) {
        return <AppLayout>
            <PageHeading eyebrow='Weekend preview' title={weekend.country} description={weekend.circuit} />
            <div className='rounded-xl border border-zinc-800 p-5 text-sm space-y-3'>
                <p>Results pending until sessions finish.</p>
                {weekend.sessions.map(s => <div key={s.dateStart} className='flex justify-between gap-4'>
                    <strong>{s.sessionName}</strong><time dateTime={s.dateStart}>{new Date(s.dateStart).toLocaleString()}</time>
                </div>)}
            </div>
        </AppLayout>;
    }

    if (results.length === 0) {
        return (
            <AppLayout>
                <div className='max-w-md mx-auto text-center py-20 px-4 space-y-4'>
                    <div className='inline-flex items-center justify-center w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 font-mono text-xl'>
                        ?
                    </div>
                    <div className='space-y-1.5'>
                        <p className='text-zinc-200 font-bold tracking-tight'>No data available</p>
                        <p className='text-zinc-400 text-xs leading-relaxed'>
                            Results for this race weekend haven&apos;t been published or loaded yet.
                            Check back once track sessions finish!
                        </p>
                    </div>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout>
            <div className='space-y-6'>
                <PageHeading eyebrow='Grand Prix results' title={countryName} description={circuit || 'Race weekend analysis, results and telemetry.'} actions={<AskAnalystButton
                        question={`Walk me through the ${countryName} Grand Prix${circuit ? ` at ${circuit}` : ''}: who won and why?`}
                    />} />

                {/* Session Select Bar */}
                <div className='bg-zinc-950/60 border border-zinc-800/60 rounded-xl p-1 backdrop-blur-md shadow-inner'>
                    <div
                        role='group'
                        aria-label='Sessions'
                        className='flex gap-1 overflow-x-auto scrollbar-none snap-x'
                    >
                        {results.map((race) => {
                            const isActive = activeSessionKey === race.sessionKey;
                            return (
                                <button
                                    key={race.sessionKey}
                                    aria-pressed={isActive}
                                    onClick={() => {
                                        setActiveSessionKey(race.sessionKey);
                                        setActiveTab('classification');
                                    }}
                                    className={`snap-center px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all whitespace-nowrap ${
                                        isActive
                                            ? 'bg-zinc-800 text-white shadow-md border border-zinc-700/60'
                                            : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/50 border border-transparent'
                                    }`}
                                >
                                    {race.sessionName}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* View State Navigation Tabs */}
                <TabBar
                    tabs={visibleTabs}
                    active={activeTab}
                    onChange={setActiveTab}
                    label='Race views'
                    idPrefix='race'
                />

                {/* Render Selection Context */}
                {activeRace && (
                    <section
                        role='tabpanel'
                        id='race-panel'
                        aria-labelledby={`race-tab-${activeTab}`}
                        className='animate-in fade-in slide-in-from-bottom-2 duration-300 ease-out'
                    >
                        {activeTab === 'classification' && (
                            <div className='space-y-6'>
                                {isGridSession && (
                                    <RaceSummaryChips
                                        summary={buildRaceSummary(
                                            activeRace.classification,
                                            activeRace.raceControl,
                                            activeRace.weather
                                        )}
                                    />
                                )}
                                <WeatherPanel weather={activeRace.weather} />
                                {isGridSession ? (
                                    activeGridPair ? (
                                        <>
                                            <GridVsRaceView
                                                pairs={gridRacePairs}
                                                lookup={driverLookup}
                                                activeSessionName={activeRace.sessionName}
                                                leftSlot={
                                                    <RaceResultsTable
                                                        classification={activeRace.classification}
                                                        lookup={driverLookup}
                                                        sessionName={activeRace.sessionName}
                                                    />
                                                }
                                            />
                                            <PositionByLapChart
                                                key={activeRace.sessionKey}
                                                sessionKey={activeRace.sessionKey}
                                                driversList={activeRace.classification}
                                                grid={activeGridPair.grid}
                                                lookup={driverLookup}
                                                raceControl={activeRace.raceControl}
                                            />
                                        </>
                                    ) : (
                                        <div className='grid grid-cols-1 xl:grid-cols-2 gap-6 items-start'>
                                            <RaceResultsTable
                                                classification={activeRace.classification}
                                                lookup={driverLookup}
                                                sessionName={activeRace.sessionName}
                                            />
                                            <GridVsRaceUnavailable results={results} />
                                        </div>
                                    )
                                ) : (
                                    <RaceResultsTable
                                        classification={activeRace.classification}
                                        lookup={driverLookup}
                                        sessionName={activeRace.sessionName}
                                    />
                                )}
                            </div>
                        )}
                        {activeTab === 'replay' && (
                            <RaceReplay
                                key={activeRace.sessionKey}
                                sessionKey={activeRace.sessionKey}
                                driversList={activeRace.classification}
                                grid={activeGridPair?.grid ?? []}
                                stints={activeRace.stints}
                                pitStops={activeRace.pitStops}
                                raceControl={activeRace.raceControl}
                                lookup={driverLookup}
                            />
                        )}
                        {activeTab === 'racecontrol' && (
                            <RaceControlPanel raceControl={activeRace.raceControl} />
                        )}
                        {activeTab === 'strategy' && (
                            <div className='space-y-6'>
                                <div className='grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 items-stretch'>
                                    <div className='flex flex-col *:flex-1'>
                                        <RaceStrategyTable laps={activeSessionLaps}
                                            pitStops={activeRace.pitStops}
                                            stints={activeRace.stints}
                                            lookup={driverLookup}
                                            results={activeRace.classification}
                                            raceControl={activeRace.raceControl}
                                        />
                                    </div>
                                    <div className='flex flex-col *:flex-1'>
                                        <PitStopLeaderboard raceControl={activeRace.raceControl}
                                            pitStops={activeRace.pitStops}
                                            lookup={driverLookup}
                                        />
                                    </div>
                                </div>
                                {isGridSession && (
                                    <>
                                        <UndercutCard
                                            sessionKey={activeRace.sessionKey}
                                            driversList={activeRace.classification}
                                            grid={activeGridPair?.grid ?? []}
                                            stints={activeRace.stints}
                                            pitStops={activeRace.pitStops}
                                            raceControl={activeRace.raceControl}
                                            lookup={driverLookup}
                                        />
                                        <OvertakesCard
                                            sessionKey={activeRace.sessionKey}
                                            pitStops={activeRace.pitStops}
                                            raceControl={activeRace.raceControl}
                                            lookup={driverLookup}
                                        />
                                    </>
                                )}
                            </div>
                        )}
                        {activeTab === 'pace' && (
                            <div className='space-y-6'>
                                <div
                                    className={`grid grid-cols-1 gap-6 items-stretch ${
                                        isGridSession ? 'xl:grid-cols-2' : ''
                                    }`}
                                >
                                    <div className='flex flex-col *:flex-1'>
                                        <LapPaceChart
                                            sessionKey={activeRace.sessionKey}
                                            driversList={activeRace.classification}
                                            lookup={driverLookup}
                                            raceControl={activeRace.raceControl}
                                        />
                                    </div>
                                    {isGridSession && (
                                        <div className='flex flex-col *:flex-1'>
                                            <TyreDegradationCard
                                                sessionKey={activeRace.sessionKey}
                                                stints={activeRace.stints?.filter(s => !conflicts(s, activeRace.pitStops ?? []))}
                                                raceControl={activeRace.raceControl}
                                            />
                                        </div>
                                    )}
                                </div>
                                <LapHeatmapGrid
                                    sessionKey={activeRace.sessionKey}
                                    driversList={activeRace.classification}
                                    lookup={driverLookup}
                                />
                                <div className='grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6 items-stretch'>
                                    <SectorDurationTable
                                        sessionKey={activeRace.sessionKey}
                                        driversList={activeRace.classification}
                                        lookup={driverLookup}
                                    />
                                    <SectorSpeedTable
                                        sessionKey={activeRace.sessionKey}
                                        lookup={driverLookup}
                                    />
                                    <div className='md:col-span-2 2xl:col-span-1'>
                                        <PaceConsistencyCard
                                            sessionKey={activeRace.sessionKey}
                                            lookup={driverLookup}
                                            raceControl={activeRace.raceControl}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                        {activeTab === 'history' && (
                            <PastWinnersCard meetingKey={activeRace.meetingKey} />
                        )}
                    </section>
                )}
            </div>
        </AppLayout>
    );
}
