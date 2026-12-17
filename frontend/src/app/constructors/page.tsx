'use client';

import { QualiPaceCard } from '@/components/dashboard/QualiPaceCard';
import { TeammateBattles } from '@/components/dashboard/TeammateBattles';
import AppLayout from '@/components/layout/AppLayout';
import { SeasonDataStatus } from '@/components/ui/SeasonDataStatus';
import { SeasonSelector } from '@/components/ui/SeasonSelector';
import { useDashboardSeason } from '@/hooks/useDashboardSeason';
import { TeamTable } from '@/components/table/TeamTable';
import { usePageTitle } from '@/hooks/usePageTitle';
import { getChronologicalMeetingOrder } from '@/lib/racePoints';
import Link from 'next/link';
import { useMemo } from 'react';
import { PageHeading } from '@/components/ui/PageHeading';

export default function ConstructorsPage() {
    usePageTitle('Constructors');

    const { season, selectSeason, teams, drivers, rows: seasonRows, races, loading, error } =
        useDashboardSeason();

    const meetingOrder = useMemo(() => getChronologicalMeetingOrder(races), [races]);

    return (
        <AppLayout>
            <PageHeading
                eyebrow='Championship'
                title={`${season} Constructor Standings`}
                description='Team points, qualifying pace and intra-team battles.'
                actions={
                    <div className='flex items-center gap-3'>
                        <SeasonSelector season={season} onChange={selectSeason} />
                        {teams.length > 0 && (
                            <Link href='/constructors/compare'
                                className='rounded-md border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/[0.08]'>
                                Compare Constructors
                            </Link>
                        )}
                    </div>
                }
            />
            {loading ? (
                <div className='h-96 bg-zinc-900/40 border border-zinc-800/50 rounded-xl animate-pulse' />
            ) : teams.length === 0 ? (
                <SeasonDataStatus year={season} error={error} />
            ) : (
                <div className='space-y-6'>
                    <div className='grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch'>
                        <div className='flex flex-col *:flex-1'>
                            <TeamTable standings={teams} />
                        </div>
                        <div className='flex flex-col *:flex-1'>
                            <QualiPaceCard
                                rows={seasonRows}
                                drivers={drivers}
                                meetingOrder={meetingOrder}
                            />
                        </div>
                    </div>
                    <TeammateBattles rows={seasonRows} drivers={drivers} />
                </div>
            )}
        </AppLayout>
    );
}
