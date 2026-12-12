'use client';

import { isNavActive, navItems } from '@/components/layout/navItems';
import { CONTENT_WIDTH } from '@/lib/layout';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function Topbar() {
    const pathname = usePathname();
    const [time, setTime] = useState<string>('00:00:00 LCL');

    useEffect(() => {
        const updateClock = () => {
            const now = new Date();

            // Format to visitor's local system time (e.g., 14:05:23)
            const timeString = now.toLocaleTimeString(undefined, {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
            });

            // Extract the local short timezone code (e.g., SGT, EST, BST)
            const tzString = now
                .toLocaleTimeString(undefined, { timeZoneName: 'short' })
                .split(' ')
                .pop();

            setTime(`${timeString} ${tzString || ''}`);
        };

        updateClock();
        const intervalId = setInterval(updateClock, 1000);

        return () => clearInterval(intervalId);
    }, []);

    return (
        <header className='sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#090b0e]/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl'>
            <div className='h-[2px] w-full bg-[#e10600]' />

            <div
                className={`${CONTENT_WIDTH} mx-auto flex h-[4.25rem] items-center justify-between px-4 sm:px-6 lg:h-[4.75rem] lg:px-10`}
            >
                {/* 1. Left Side: Brand Logo Mark */}
                <Link
                    href='/'
                    className='group flex items-center gap-3 transition-opacity hover:opacity-85'
                >
                    <span className='flex h-9 w-9 items-center justify-center rounded-md bg-[#e10600] font-mono text-sm font-black tracking-tight text-white'>F1</span>
                    <span className='flex flex-col leading-none'>
                        <span className='text-[15px] font-bold tracking-tight text-white'>Pitwall</span>
                        <span className='mt-1 text-[9px] font-semibold uppercase tracking-[.2em] text-zinc-500'>Race intelligence</span>
                    </span>
                </Link>

                {/* 2. Center: Modular Application Navigation Bar (desktop; phones use the bottom bar) */}
                <nav
                    aria-label='Main'
                    className='hidden h-full items-center gap-1 lg:flex'
                >
                    {navItems.map((item) => {
                        const isActive = isNavActive(pathname, item.href);
                        const Icon = item.icon;

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={isActive ? 'page' : undefined}
                                className={`relative flex h-full items-center gap-2 border-b-2 px-4 pt-0.5 text-[13px] font-medium transition-colors ${
                                    isActive
                                        ? 'border-[#e10600] text-white'
                                        : 'border-transparent text-zinc-400 hover:text-zinc-100'
                                }`}
                            >
                                <Icon
                                    className={`h-4 w-4 transition-colors ${
                                        isActive
                                            ? 'text-[#ff3028]'
                                            : 'text-zinc-500'
                                    }`}
                                />
                                <span>{item.label}</span>
                            </Link>
                        );
                    })}
                </nav>

                {/* 3. Right Side: Synced Live Local User Clock */}
                <div className='flex items-center gap-3'>
                    <div className='flex items-center gap-2 rounded-md border border-white/[0.09] bg-white/[0.025] px-2.5 py-2 sm:px-3'>
                        <span className='hidden text-[9px] font-semibold uppercase tracking-[.14em] text-zinc-500 sm:inline'>Local</span>
                        <span className='font-mono text-[11px] font-medium tabular-nums text-zinc-200 sm:text-xs'>
                            {time || '00:00:00 LCL'}
                        </span>
                    </div>
                </div>
            </div>
        </header>
    );
}
