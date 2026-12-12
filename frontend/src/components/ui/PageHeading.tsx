import type { ReactNode } from 'react';

export function PageHeading({
    title,
    description,
    eyebrow,
    actions,
}: {
    title: string;
    description?: string;
    eyebrow?: string;
    actions?: ReactNode;
}) {
    return (
        <div className='mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5'>
            <div className='min-w-0'>
                {eyebrow && (
                    <p className='mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-[#ff514a]'>
                        {eyebrow}
                    </p>
                )}
                <h1 className='text-2xl font-bold tracking-tight text-white sm:text-[30px]'>
                    {title}
                </h1>
                {description && <p className='mt-1.5 max-w-2xl text-sm leading-relaxed text-zinc-400'>{description}</p>}
            </div>
            {actions}
        </div>
    );
}
