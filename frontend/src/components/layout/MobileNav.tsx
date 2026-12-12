'use client';

import { isNavActive, navItems } from '@/components/layout/navItems';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function MobileNav() {
    const pathname = usePathname();

    return (
        <nav
            aria-label='Main'
            className='fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.09] bg-[#090b0e]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden'
        >
            <div className='grid grid-cols-5'>
                {navItems.map((item) => {
                    const isActive = isNavActive(pathname, item.href);
                    const Icon = item.icon;

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isActive ? 'page' : undefined}
                        className={`relative flex min-h-16 flex-col items-center justify-center gap-1.5 transition-colors active:bg-white/[0.04] ${
                                isActive ? 'text-white' : 'text-zinc-500'
                            }`}
                        >
                            {isActive && (
                                <span className='absolute top-0 h-[2px] w-8 rounded-full bg-[#e10600]' />
                            )}
                            <Icon className={`h-[18px] w-[18px] ${isActive ? 'text-[#ff3028]' : ''}`} />
                            <span className='text-[10px] font-medium'>
                                {item.label}
                            </span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
