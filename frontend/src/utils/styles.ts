export const getPositionColor = (position: number): string => {
    if (position === 1) return 'text-amber-400';
    if (position === 2) return 'text-zinc-300';
    if (position === 3) return 'text-amber-600';
    return 'text-zinc-100';
};

export const TABLE_CONTAINER_CLASS =
    'overflow-x-auto rounded-lg border border-white/[0.09] bg-[#101317]';

export const TABLE_THEAD_CLASS =
    'border-b border-white/[0.08] bg-[#15191e] text-[11px] font-semibold tracking-wide text-zinc-400';

export const SCROLL_PANEL_CLASS =
    'overflow-x-auto md:max-h-[38rem] md:overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent md:[&_thead_th]:sticky md:[&_thead_th]:top-0 md:[&_thead_th]:z-10 md:[&_thead_th]:bg-zinc-900';

export const SCROLL_PANEL_SHORT_CLASS =
    'overflow-x-auto md:max-h-[22rem] md:overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent md:[&_thead_th]:sticky md:[&_thead_th]:top-0 md:[&_thead_th]:z-10 md:[&_thead_th]:bg-zinc-900';
