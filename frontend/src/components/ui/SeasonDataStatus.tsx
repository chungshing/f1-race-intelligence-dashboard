export function SeasonDataStatus({ year, error = false }: { year: number; error?: boolean }) {
    return (
        <div role='status' className='rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-sm text-zinc-400'>
            {error
                ? `Could not load ${year} results or standings. Try again shortly.`
                : `No ${year} results or standings are available yet.`}
        </div>
    );
}
