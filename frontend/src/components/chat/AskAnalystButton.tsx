'use client';

import { askAnalyst } from '@/lib/analyst';
import { Sparkles } from 'lucide-react';

export function AskAnalystButton({ question }: { question: string }) {
    return (
        <button
            type='button'
            onClick={() => askAnalyst(question)}
            title={question}
            className='inline-flex min-h-9 items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-100 transition-colors hover:bg-red-500/20'
        >
            <Sparkles className='h-3.5 w-3.5 text-red-400' aria-hidden='true' />
            Ask the analyst
        </button>
    );
}
