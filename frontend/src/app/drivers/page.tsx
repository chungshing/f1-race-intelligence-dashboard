'use client';

import { PlacesGainedCard } from '@/components/dashboard/PlacesGainedCard';
import { PoleStatsCard } from '@/components/dashboard/PoleStatsCard';
import { ResultsMatrix } from '@/components/dashboard/ResultsMatrix';
import AppLayout from '@/components/layout/AppLayout';
import { DriverTable } from '@/components/table/DriverTable';
import { SeasonDataStatus } from '@/components/ui/SeasonDataStatus';
import { SeasonSelector } from '@/components/ui/SeasonSelector';
import { useDashboardSeason } from '@/hooks/useDashboardSeason';
import { TabBar } from '@/components/ui/TabBar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { buildPlacesGained } from '@/lib/placesGained';
import { buildPoleStats } from '@/lib/poles';
import { buildResultsMatrix } from '@/lib/resultsMatrix';
import { buildRecentForm } from '@/utils/form';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PageHeading } from '@/components/ui/PageHeading';

type Tab = 'standings' | 'results' | 'stats';

const TABS: { key: Tab; label: string }[] = [
    { key: 'standings', label: 'Standings' },
    { key: 'results', label: 'Season Results' },
    { key: 'stats', label: 'Season Stats' },
];

export default function DriversPage() {
    usePageTitle('Drivers');

    const [activeTab, setActiveTab] = useState<Tab>('standings');

    const {
        season, selectSeason, drivers: standings, rows: seasonRows, races, loading, error,
    } = useDashboardSeason();

    const formMap = useMemo(() => {
        const rows = buildRecentForm(
            seasonRows,
            standings.map((s) => s.driverNumber), 5, races
        );
        return Object.fromEntries(rows.map((r) => [r.driverNumber, r.results]));
    }, [seasonRows, standings, races]);

    const poleSummary = useMemo(
        () => buildPoleStats(seasonRows, standings),
        [seasonRows, standings]
    );

    const placesGained = useMemo(
        () => buildPlacesGained(seasonRows, standings),
        [seasonRows, standings]
    );

    const resultsMatrix = useMemo(
        () => buildResultsMatrix(seasonRows, standings, races),
        [seasonRows, standings, races]
    );

    return (
        <AppLayout>
            <PageHeading
                eyebrow='Championship'
                title={`${season} Driver Standings`}
                description='Points, form and race results across the season.'
                actions={
                    <div className='flex items-center gap-3'>
                        <SeasonSelector season={season} onChange={selectSeason} />
                        {standings.length > 0 && (
                            <Link href='/drivers/compare'
                                className='rounded-md border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/[0.08]'>
                                Compare Drivers
                            </Link>
                        )}
                    </div>
                }
            />

            <TabBar
                tabs={TABS}
                active={activeTab}
                onChange={setActiveTab}
                label='Driver views'
                idPrefix='drivers'
                className='mb-6'
            />

            <div role='tabpanel' id='drivers-panel' aria-labelledby={`drivers-tab-${activeTab}`}>
                {loading ? (
                    <div className='h-96 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
                ) : standings.length === 0 ? (
                    <SeasonDataStatus year={season} error={error} />
                ) : (
                    <>
                        {activeTab === 'standings' && (
                            <DriverTable standings={standings} formMap={formMap} />
                        )}
                        {activeTab === 'results' && <ResultsMatrix matrix={resultsMatrix} />}
                        {activeTab === 'stats' && (
                            <div className='grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch'>
                                <div className='flex flex-col *:flex-1'>
                                    <PoleStatsCard summary={poleSummary} />
                                </div>
                                <div className='flex flex-col *:flex-1'>
                                    <PlacesGainedCard summary={placesGained} />
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </AppLayout>
    );
}
