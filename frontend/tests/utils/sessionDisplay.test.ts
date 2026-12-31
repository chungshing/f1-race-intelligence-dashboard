import { expect, it } from 'vitest';
import { gapLabel, lapTime } from '@/utils/sessionDisplay';
import { raceLabels } from '@/utils/seasonCells';

it('formats session seconds without changing existing lap strings or missing values', () => {
    expect(lapTime('92.064')).toBe('1:32.064');
    expect(lapTime(95.13)).toBe('1:35.130');
    expect(lapTime('1:35.130')).toBe('1:35.130');
    expect(lapTime(null)).toBe('—');
    expect(lapTime(59.9999)).toBe('1:00.000');
});

it('keeps lap deficits and avoids duplicate signs', () => {
    expect(gapLabel('+0.4')).toBe('+0.400');
    expect(gapLabel('1 LAP')).toBe('1 LAP');
    expect(gapLabel(null)).toBe('—');
});

it('disambiguates repeat hosts across the selected calendar', () => {
    const names = raceLabels(['Catalunya', 'Madring', 'Sepang'].map((circuit, meetingKey) =>
        ({ meetingKey, circuit, country: meetingKey === 2 ? 'Bahrain' : 'Spain' })));
    expect([...names.values()]).toEqual(['Spain (Catalunya)', 'Spain (Madring)', 'Bahrain']);
});
