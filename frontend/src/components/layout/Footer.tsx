import { CONTENT_WIDTH } from '@/lib/layout';

export default function Footer() {
    return (
        <footer className='border-t border-white/[0.07] px-4 py-5 sm:px-6 lg:px-10'>
            <div className={`${CONTENT_WIDTH} mx-auto flex flex-wrap items-center justify-between gap-2`}>
                <span className='text-[10px] font-medium uppercase tracking-[.14em] text-zinc-500'>
                    F1 Pitwall · Data via OpenF1
                </span>
                <span className='text-[10px] text-zinc-600'>
                    Not affiliated with Formula 1
                </span>
            </div>
        </footer>
    );
}
