'use client';

import AppLayout from '@/components/layout/AppLayout';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { PageHeading } from '@/components/ui/PageHeading';

type SyncRunStatus = {
    state: string;
    summary: string;
};

export default function AdminSyncPage() {
    const queryClient = useQueryClient();
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncMessage, setSyncMessage] = useState('');
    const [cacheRefreshed, setCacheRefreshed] = useState(false);

    useEffect(() => {
        if (!isSyncing) return;
        let timer: ReturnType<typeof setTimeout>;
        let active = true;

        const pollStatus = async () => {
            try {
                const response = await fetch('/api/sync', { cache: 'no-store' });
                if (!response.ok) throw new Error('Sync status unavailable');
                const status = (await response.json()) as SyncRunStatus;
                if (!active) return;

                if (status.state === 'RUNNING') {
                    setSyncMessage('Accepted; the backend is syncing in the background.');
                    timer = setTimeout(pollStatus, 5000);
                    return;
                }

                setSyncMessage(
                    status.state === 'COMPLETED'
                        ? `Sync completed. ${status.summary}`
                        : status.state === 'COMPLETED_WITH_ERRORS' || status.state === 'FAILED'
                          ? `Sync finished with issues. ${status.summary}`
                          : `Latest sync status: ${status.state}. ${status.summary}`
                );
                setIsSyncing(false);
            } catch {
                if (active) timer = setTimeout(pollStatus, 10000);
            }
        };

        timer = setTimeout(pollStatus, 3000);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [isSyncing]);

    const handleManualSync = async () => {
        if (isSyncing) return;
        setIsSyncing(true);

        try {
            const response = await fetch('/api/sync', { method: 'POST' });

            if (response.status === 202) {
                setSyncMessage('Sync accepted; waiting for the backend to report completion.');
            } else if (response.status === 401) {
                alert('Unauthorized: Invalid backend validation token.');
                setIsSyncing(false);
            } else if (response.status === 409) {
                setSyncMessage('A pipeline sync is already running. Checking its status.');
            } else if (response.status === 404) {
                alert('Sync endpoint not found. Check your API route.');
                setIsSyncing(false);
            } else {
                throw new Error(`Server returned status: ${response.status}`);
            }
        } catch (error) {
            console.warn('Backend unreachable.', error);
            alert('Backend unreachable. Try again in a minute.');
            setIsSyncing(false);
        }
    };

    const [meetingKey, setMeetingKey] = useState('');
    const [backfillResult, setBackfillResult] = useState<string | null>(null);
    const [backfilling, setBackfilling] = useState(false);
    const parsedMeetingKey = Number(meetingKey);
    const isMeetingKeyValid =
        meetingKey.trim() !== '' && Number.isSafeInteger(parsedMeetingKey) && parsedMeetingKey > 0;

    const handleBackfill = async () => {
        if (!isMeetingKeyValid || backfilling) return;
        setBackfilling(true);
        setBackfillResult(null);

        try {
            const response = await fetch('/api/backfill', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ meetingKey: parsedMeetingKey }),
            });
            const text = await response.text();
            setBackfillResult(text);
        } catch {
            setBackfillResult('Failed to reach backend.');
        } finally {
            setBackfilling(false);
        }
    };

    // Pages keep data for up to 10 minutes. After a sync finishes, this marks everything
    // stale so the next page you open loads fresh data instead of the cached copy.
    const handleRefreshCache = () => {
        queryClient.invalidateQueries();
        setCacheRefreshed(true);
        setTimeout(() => setCacheRefreshed(false), 4000);
    };

    return (
        <AppLayout>
            <div className='space-y-5 text-zinc-100'>
                <PageHeading eyebrow='Operations' title='Data Sync' description='Manual pipeline controls and cached data management.' />

                <button
                    type='button'
                    onClick={handleManualSync}
                    disabled={isSyncing}
                    className={`flex items-center gap-2 px-3.5 py-2 text-xs font-bold uppercase tracking-wider rounded-lg border transition-all ${
                        isSyncing
                            ? 'bg-zinc-900 border-zinc-800 text-zinc-400 cursor-not-allowed'
                            : 'bg-zinc-950 hover:bg-zinc-900 border-zinc-800 text-zinc-200 active:scale-95'
                    }`}
                >
                    {isSyncing ? (
                        <>
                            <svg
                                className='animate-spin h-3.5 w-3.5 text-zinc-400'
                                fill='none'
                                viewBox='0 0 24 24'
                            >
                                <circle
                                    className='opacity-25'
                                    cx='12'
                                    cy='12'
                                    r='10'
                                    stroke='currentColor'
                                    strokeWidth='4'
                                />
                                <path
                                    className='opacity-75'
                                    fill='currentColor'
                                    d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'
                                />
                            </svg>
                            Syncing Live Data...
                        </>
                    ) : (
                        <>
                            <svg
                                className='h-3.5 w-3.5'
                                fill='none'
                                stroke='currentColor'
                                strokeWidth='2'
                                viewBox='0 0 24 24'
                            >
                                <path
                                    strokeLinecap='round'
                                    strokeLinejoin='round'
                                    d='M4 4v5h.582m15.356 2A8.001 8.001 0 1121.253 8H18'
                                />
                            </svg>
                            Sync Session Data
                        </>
                    )}
                </button>
                {syncMessage && (
                    <p role='status' aria-live='polite' className='text-xs text-zinc-400'>
                        {syncMessage}
                    </p>
                )}

                <div className='pt-6 border-t border-zinc-800/40 space-y-3'>
                    <h2 className='text-sm font-bold text-zinc-200'>Backfill Specific Meeting</h2>
                    <p className='text-xs text-zinc-400'>
                        Re-syncs results and laps for a past meeting_key without touching current
                        data.
                    </p>
                    <div className='flex gap-2'>
                        <input
                            type='number'
                            min={1}
                            step={1}
                            value={meetingKey}
                            onChange={(e) => setMeetingKey(e.target.value)}
                            placeholder='Meeting key (e.g. 1292)'
                            aria-label='Meeting key to backfill'
                            aria-describedby='meeting-key-help'
                            className='bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 flex-1'
                        />
                        <button
                            type='button'
                            onClick={handleBackfill}
                            disabled={!isMeetingKeyValid || backfilling}
                            className='text-xs font-bold px-3 py-2 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 rounded-lg transition-colors disabled:opacity-50'
                        >
                            {backfilling ? 'Backfilling...' : 'Backfill'}
                        </button>
                    </div>
                    <p id='meeting-key-help' className='text-[11px] text-zinc-500'>
                        Enter a positive whole-number meeting key.
                    </p>
                    {backfillResult && (
                        <p
                            role='status'
                            aria-live='polite'
                            className='text-xs text-zinc-400 bg-zinc-950 border border-zinc-800 rounded-lg p-3'
                        >
                            {backfillResult}
                        </p>
                    )}
                </div>

                <div className='pt-6 border-t border-zinc-800/40 space-y-3'>
                    <h2 className='text-sm font-bold text-zinc-200'>Cached Data</h2>
                    <p className='text-xs text-zinc-400'>
                        Pages reuse loaded data for up to 10 minutes (and keep a saved copy in this
                        browser). Run this after a sync or backfill finishes to load fresh data on
                        the next page you open.
                    </p>
                    <div className='flex items-center gap-3'>
                        <button
                            type='button'
                            onClick={handleRefreshCache}
                            className='text-xs font-bold px-3 py-2 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-200 rounded-lg transition-colors'
                        >
                            Refresh cached data
                        </button>
                        {cacheRefreshed && (
                            <span
                                role='status'
                                aria-live='polite'
                                className='text-xs text-emerald-400'
                            >
                                Cache marked stale. Open any page to load fresh data.
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
