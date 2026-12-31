export function lapTime(raw: string | number | null) {
    if (raw == null || raw === '') return '—';
    const seconds = Number(raw);
    if (!Number.isFinite(seconds)) return String(raw);
    if (seconds <= 0) return '—';
    const ms = Math.round(seconds * 1000);
    return `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(3).padStart(6, '0')}`;
}

export function gapLabel(raw: string | null) {
    if (raw == null || raw === '') return '—';
    const gap = Number(raw);
    if (!Number.isFinite(gap)) return raw;
    return gap > 0 ? `+${gap.toFixed(3)}` : '—';
}
