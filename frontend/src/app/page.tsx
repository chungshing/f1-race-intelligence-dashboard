'use client';

import { ChampionshipCard } from '@/components/dashboard/ChampionshipCard';
import { LastRaceRecap } from '@/components/dashboard/LastRaceRecap';
import { PointsProgressionChart } from '@/components/dashboard/PointsProgressionChart';
import AppLayout from '@/components/layout/AppLayout';
import { DriverTable } from '@/components/table/DriverTable';
import RaceWeekendCard from '@/components/table/RaceWeekendCard';
import { TeamTable } from '@/components/table/TeamTable';
import { Card, CardBody, CardHeader, CardMeta } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SeasonDataStatus } from '@/components/ui/SeasonDataStatus';
import { useDashboardSeason, useSessionRoster } from '@/hooks/useDashboardSeason';
import { SeasonSelector } from '@/components/ui/SeasonSelector';
import { usePageTitle } from '@/hooks/usePageTitle';
import { buildPointsProgression } from '@/lib/pointsProgression';
import { buildRecentForm } from '@/utils/form';
import { getNextRaceWeekend } from '@/utils/race';
import { CalendarDays, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { PageHeading } from '@/components/ui/PageHeading';

type TabType = 'drivers' | 'constructors';

const STANDINGS_TABS: { key: TabType; label: string }[] = [
    { key: 'drivers', label: 'Drivers' },
    { key: 'constructors', label: 'Constructors' },
];

// Wake Render from cold sleep once per page load, not on every visit to the home page.
let renderPinged = false;

export default function Home() {
    usePageTitle();

    const {
        season, selectSeason, races, rows, latestRace, latestRaceSession,
        drivers: standings, teams, lookup, loading, error, calendarLoading, calendarError,
    } = useDashboardSeason();
    const [activeTab, setActiveTab] = useState<TabType>('drivers');
    const raceRoster = useSessionRoster(latestRaceSession?.session_key ?? null);
    const nextRace = useMemo(() => getNextRaceWeekend(races), [races]);

    const progression = useMemo(
        () => buildPointsProgression(standings.slice(0, 5), rows, races),
        [standings, rows, races]
    );

    useEffect(() => {
        if (renderPinged) return;
        renderPinged = true;
        fetch('https://f1-race-intelligence-dashboard.onrender.com/api/health').catch(() => null);
    }, []);

    const formMap = useMemo(() => {
        const form = buildRecentForm(rows, standings.map((driver) => driver.driverNumber), 5, races);
        return Object.fromEntries(form.map((driver) => [driver.driverNumber, driver.results]));
    }, [rows, standings, races]);
    const hasStandings = standings.length > 0 || teams.length > 0;

    return (
        <AppLayout>
            <div className='space-y-6 text-zinc-100'>
                <PageHeading
                    eyebrow='Race intelligence'
                    title={`${season} Season Overview`}
                    description='Championship standings, race form and the next weekend at a glance.'
                    actions={<div className='flex items-center gap-3'><span className='text-[10px] font-bold uppercase tracking-widest text-zinc-500'>Season</span><SeasonSelector season={season} onChange={selectSeason} /></div>}
                />

                <div className='grid grid-cols-1 lg:grid-cols-3 gap-6 items-start'>
                    {/* Left: last race, then standings */}
                    <div className='lg:col-span-2 space-y-6 min-w-0'>
                        {loading ? (
                            <div className='h-52 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
                        ) : (
                            latestRace && (
                                <LastRaceRecap
                                    meetingKey={latestRace.meetingKey}
                                    country={latestRace.country}
                                    lookup={raceRoster ?? lookup}
                                />
                            )
                        )}

                        <div className='space-y-4'>
                            <div className='flex items-center justify-between gap-4'>
                                <SegmentedControl
                                    options={STANDINGS_TABS}
                                    value={activeTab}
                                    onChange={setActiveTab}
                                    label='Standings'
                                    className='w-full max-w-60'
                                />
                                {hasStandings && (
                                    <Link
                                        href={activeTab === 'drivers' ? '/drivers' : '/constructors'}
                                        className='text-[11px] font-bold text-zinc-400 hover:text-zinc-200 transition-colors tracking-tight whitespace-nowrap'
                                    >
                                        View Full Standings →
                                    </Link>
                                )}
                            </div>

                            {loading ? (
                                <div className='h-96 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
                            ) : (activeTab === 'drivers' ? standings.length : teams.length) === 0 ? (
                                <SeasonDataStatus year={season} error={error} />
                            ) : activeTab === 'drivers' ? (
                                <DriverTable standings={standings} limit={10} formMap={formMap} />
                            ) : (
                                <TeamTable standings={teams} />
                            )}
                        </div>
                    </div>

                    {/* Right: the championship picture, then the next race weekend */}
                    <div className='lg:col-span-1 space-y-6 min-w-0'>
                        {hasStandings ? (
                            <ChampionshipCard key={season} drivers={standings} teams={teams} races={races} />
                        ) : loading ? (
                            <div className='h-64 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
                        ) : null}

                        <div className='space-y-2'>
                            <h3 className='text-[10px] font-bold uppercase tracking-widest text-zinc-400 px-1'>
                                Next Race Weekend
                            </h3>
                            {nextRace ? (
                                <RaceWeekendCard variant='card' data={nextRace} />
                            ) : calendarLoading ? (
                                <div className='h-44 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
                            ) : (
                                <Card>
                                    <CardHeader icon={CalendarDays} title={calendarError || races.length === 0 ? 'Calendar unavailable' : 'Season complete'} />
                                    <CardBody className='space-y-3'>
                                        <p className='text-sm leading-relaxed text-zinc-400'>
                                            {calendarError || races.length === 0
                                                ? `The ${season} calendar could not be loaded or has not been published.`
                                                : `There are no upcoming race weekends on the ${season} calendar.`}
                                        </p>
                                        <Link
                                            href='/races'
                                            className='inline-flex min-h-10 items-center text-xs font-semibold text-zinc-200 transition-colors hover:text-white'
                                        >
                                            Review the race calendar <span aria-hidden='true' className='ml-1'>→</span>
                                        </Link>
                                    </CardBody>
                                </Card>
                            )}
                        </div>
                    </div>
                </div>

                {/* Points Progression Chart */}
                {progression.series.length > 0 && progression.points.length > 0 && <Card>
                    <CardHeader
                        icon={TrendingUp}
                        title='Championship Battle'
                        right={<CardMeta>Top 5 drivers, points by round</CardMeta>}
                    />
                    <CardBody>
                        <PointsProgressionChart
                            series={progression.series}
                            points={progression.points}
                        />
                    </CardBody>
                </Card>}
            </div>
        </AppLayout>
    );
}
