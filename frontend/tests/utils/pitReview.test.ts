import { expect, it } from 'vitest';
import { conflicts } from '@/utils/stintChecks';
import { buildPitStopLeaderboard } from '@/utils/performace';
import { findVenue } from '@/lib/venues';
import { suspensionVisits } from '@/utils/raceControl';
import { buildRaceSummary } from '@/utils/raceSummary';
import type { RaceControlEvent } from '@/types/results';

const pits = [
    { driver_number: 12, lap_number: 44, stop_duration: null, lane_duration: 27.2, date: '' },
    { driver_number: 3, lap_number: 43, stop_duration: 2.2, lane_duration: 27.642, date: '' },
];

it('keeps stationary and lane rankings separate', () => {
    expect(buildPitStopLeaderboard(pits).map(r => r.bestStop)).toEqual([2.2]);
    expect(buildPitStopLeaderboard(pits, 'lane').map(r => r.bestStop)).toEqual([27.2, 27.642]);
});

it('distinguishes a reported stint spanning a visit from a supported change', () => {
    const stint = { driver_number: 3, stint_number: 4, lap_start: 10, lap_end: 55,
        compound: 'SOFT', tyre_age_at_start: 3 };
    expect(conflicts(stint, pits)).toBe(true);
    expect(conflicts({ ...stint, driver_number: 12, lap_start: 45 }, pits)).toBe(false);
});

it('prefers a specific circuit over event country', () => {
    expect(findVenue({ country: 'Bahrain', circuit: 'Kuala Lumpur' })?.lon).toBeCloseTo(101.74);
});

it('counts abbreviated virtual deployments separately', () => {
    const events = ['SAFETY CAR', 'VSC', 'SAFETY CAR'].map((name, i) =>
        ({ category: 'SafetyCar', lapNumber: [9, 43, 45][i], message: name + ' DEPLOYED' } as RaceControlEvent));
    expect(buildRaceSummary([], events)).toMatchObject({ safetyCars: 2, virtualSafetyCars: 1 });
});

it('excludes only a documented suspension hold, preserving ordinary and other long visits', () => {
    const events = [
        { date: '2026-09-06T13:07:43Z', lapNumber: 3, category: 'Other', flag: null, message: 'RED FLAG - RACE SUSPENDED' },
        { date: '2026-09-06T13:39:00.102Z', lapNumber: 4, message: 'SESSION STARTED' },
    ] as RaceControlEvent[];
    const held = { ...pits[0], driver_number: 63, date: '2026-09-06T13:39:08.309Z', lap_number: 3, lane_duration: 1846.2 };
    expect(suspensionVisits([held, { ...held, lap_number: 5 }, ...pits], events)).toEqual(new Set([held]));
    expect(suspensionVisits([held], []).size).toBe(0);
    expect(buildRaceSummary([], events).redFlags).toBe(1);
});
