import { TABLE_CONTAINER_CLASS } from '@/utils/styles';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

// Shared panel treatment for analytics, tables, and race weekend content.

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
    return <div className={`${TABLE_CONTAINER_CLASS} ${className}`}>{children}</div>;
}

interface CardHeaderProps {
    title: string;
    icon?: LucideIcon;
    /** Muted text next to the title */
    subtitle?: string;
    /** Controls or a short label on the right */
    right?: ReactNode;
}

export function CardHeader({ title, icon: Icon, subtitle, right }: CardHeaderProps) {
    return (
        <div className='flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-white/[0.07] px-4 py-3 sm:px-5'>
            <div className='flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0'>
                {Icon && <Icon className='w-4 h-4 text-zinc-400 shrink-0' />}
                <h3 className='text-sm font-semibold tracking-tight text-zinc-100'>
                    {title}
                </h3>
                {subtitle && (
                    <span className='text-xs text-zinc-500'>{subtitle}</span>
                )}
            </div>
            {right}
        </div>
    );
}

/** Small uppercase label for the right side of a CardHeader */
export function CardMeta({ children }: { children: ReactNode }) {
    return (
        <span className='text-[11px] font-medium text-zinc-500'>
            {children}
        </span>
    );
}

export function CardBody({
    children,
    className = '',
}: {
    children: ReactNode;
    className?: string;
}) {
    return <div className={`p-4 sm:p-5 ${className}`}>{children}</div>;
}

/** Footnote strip at the bottom of a card */
export function CardNote({ children }: { children: ReactNode }) {
    return (
        <p className='px-4 sm:px-5 py-3 border-t border-zinc-900 text-[10px] text-zinc-400 leading-relaxed'>
            {children}
        </p>
    );
}

/** Small tile for a single figure inside a card */
export function StatTile({
    label,
    children,
    className = '',
}: {
    label: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={`rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2.5 min-w-0 ${className}`}
        >
            <p className='text-[10px] font-bold uppercase tracking-wider text-zinc-400'>{label}</p>
            {children}
        </div>
    );
}
