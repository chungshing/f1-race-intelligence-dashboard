interface Option<T extends string> {
    key: T;
    label: string;
}

interface Props<T extends string> {
    options: Option<T>[];
    value: T;
    onChange: (key: T) => void;
    label: string;
    className?: string;
}

export function SegmentedControl<T extends string>({
    options,
    value,
    onChange,
    label,
    className = '',
}: Props<T>) {
    return (
        <div
            role='group'
            aria-label={label}
            className={`flex rounded-md border border-white/[0.09] bg-[#0c0e11] p-1 ${className}`}
        >
            {options.map((option) => (
                <button
                    key={option.key}
                    aria-pressed={value === option.key}
                    onClick={() => onChange(option.key)}
                    className={`min-h-9 flex-1 whitespace-nowrap rounded px-3 py-1 text-xs font-semibold transition-colors ${
                        value === option.key
                            ? 'bg-[#292d33] text-white'
                            : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}
