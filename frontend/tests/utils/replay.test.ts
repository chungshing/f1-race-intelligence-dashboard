import monza from '../fixtures/monza.json';
import sepang from '../fixtures/race_control.json';
import { buildStatusWindows, getSafetyCarWindows } from '@/utils/raceControl';
import { buildRaceSummary } from '@/utils/raceSummary';
import { buildPaceConsistency } from '@/utils/performace';
import { buildTyreDegradation } from '@/utils/tyres';

import type { SupabaseLapRow } from '@/types/laps';
import type { RaceControlEvent } from '@/types/results';
import { buildReplay } from '@/utils/replay';
import { describe, expect, it } from 'vitest';

const START = Date.parse('2026-06-01T12:00:00Z');

// One driver's laps, each starting when the previous one ended.
function laps(driver: number, durations: number[]): SupabaseLapRow[] {
    let clock = START;
    return durations.map((duration, i) => {
        const row: SupabaseLapRow = {
            session_key: 1,
            driver_number: driver,
            lap_number: i + 1,
            meeting_key: 1,
            date_start: new Date(clock).toISOString(),
            duration_sector1: null,
            duration_sector2: null,
            duration_sector3: null,
            lap_duration: duration,
            i1_speed: null,
            i2_speed: null,
            st_speed: null,
            is_pit_out_lap: false,
            segments_sector_1: [],
            segments_sector_2: [],
            segments_sector_3: [],
        };
        clock += duration * 1000;
        return row;
    });
}

const safetyCar = (message: string, lapNumber: number, date: string): RaceControlEvent => ({
    category: 'SafetyCar',
    date,
    driverNumber: null,
    flag: null,
    lapNumber,
    message,
    qualifyingPhase: null,
    scope: null,
    sector: null,
});

// Driver 1 is the quickest but starts second. Driver 3 is slowest and retires after lap 3.
const rawLaps = [
    ...laps(1, [90, 90, 90, 90, 90]),
    ...laps(2, [91, 91, 91, 91, 91]),
    ...laps(3, [92, 92, 92]),
];
const grid = [
    { driverNumber: 2, position: 1 },
    { driverNumber: 1, position: 2 },
    { driverNumber: 3, position: 3 },
];

describe('buildReplay', () => {
    const replay = buildReplay(rawLaps, grid, [], [], [], new Set([3]));

    it('has the winner leading the final lap', () => {
        const final = replay.frames[replay.maxLap];
        expect(final.drivers[0].driverNumber).toBe(1);
        expect(final.drivers[0].position).toBe(1);
    });

    it('records places gained when the quicker car gets through', () => {
        const quick = replay.frames[1].drivers.find((d) => d.driverNumber === 1)!;
        expect(quick.position).toBe(1);
        expect(quick.positionChange).toBe(1);
    });

    it('marks a retired driver as out once they stop completing laps', () => {
        const before = replay.frames[3].drivers.find((d) => d.driverNumber === 3)!;
        const after = replay.frames[4].drivers.find((d) => d.driverNumber === 3)!;
        expect(before.out).toBe(false);
        expect(after.out).toBe(true);
    });
});

describe('buildReplay: safety car', () => {
    it('marks the laps under the safety car and no others', () => {
        const replay = buildReplay(
            rawLaps,
            grid,
            [],
            [],
            [
                safetyCar('SAFETY CAR DEPLOYED', 2, '2026-06-01T12:03:00'),
                safetyCar('SAFETY CAR IN THIS LAP', 3, '2026-06-01T12:04:30'),
            ],
            new Set([3])
        );

        expect(replay.frames.map((f) => f.status)).toEqual([
            'green',
            'green',
            'SC',
            'SC',
            'green',
            'green',
        ]);
    });
});

it('closes VSC when replaced directly by SC and recognizes the finish', () => {
    const events = [
        safetyCar('VSC DEPLOYED', 2, '02'),
        safetyCar('SAFETY CAR DEPLOYED', 4, '04'),
        { ...safetyCar('CHEQUERED FLAG', 5, '05'), category: 'Flag', flag: 'CHEQUERED' },
        safetyCar('SESSION FINISHED', 5, '06'),
    ];
    expect(buildReplay(rawLaps, grid, [], [], events, new Set()).frames.map(f => f.status))
        .toEqual(['green', 'green', 'VSC', 'VSC', 'SC', 'finished']);
});

it('breaks equal crossing times consistently and puts retirements last', () => {
    const replay = buildReplay([...laps(3, [90]), ...laps(2, [90, 90]), ...laps(1, [90, 90])],
        [], [], [], [], new Set([3]));
    expect(replay.frames[1].drivers.map(d => d.driverNumber)).toEqual([1, 2, 3]);
    expect(replay.frames[2].drivers.map(d => d.position)).toEqual([1, 2, null]);
});

it('leaves missing grid slots, lap times and unsupported tyres unresolved', () => {
    const incomplete = laps(2, [91]);
    incomplete[0].lap_duration = null;
    const replay = buildReplay([...laps(1, [90, 90]), ...incomplete], [], [
        { driver_number: 1, stint_number: 1, lap_start: 1, lap_end: 2, tyre_age_at_start: 3, compound: 'SOFT' }
    ], [{ driver_number: 1, lap_number: 1, date: '', stop_duration: null, lane_duration: 27.2 }], [], new Set());
    expect(replay.frames[0].drivers[0].position).toBeNull();
    expect(replay.frames[1].drivers[1].position).toBeNull();
    expect(replay.frames[2].drivers[0].tyreAge).toBeNull();
    expect(replay.events[0].text).toContain('stationary unavailable · lane 27.20s');
});

function controls(events: typeof monza): RaceControlEvent[] {
    return events.map(e => ({
        ...e, driverNumber: e.driver_number, lapNumber: e.lap_number,
        qualifyingPhase: e.qualifying_phase,
    }));
}

it('closes Monza SC at suspension and restores post-restart pace and tyre analysis', () => {
    const events = controls(monza);
    expect(buildStatusWindows(events, 53)).toEqual([
        { kind: 'SC', start: 3, end: 3 }, { kind: 'VSC', start: 28, end: 29 },
    ]);
    const timings = laps(1, Array(53).fill(90));
    const replay = buildReplay(timings, [], [], [], events, new Set());
    expect(replay.frames[3].status).toBe('red');
    expect(replay.frames[4].status).toBe('green');
    expect(replay.frames[53].status).toBe('finished');
    const windows = getSafetyCarWindows(events);
    const clean = [1, 2, 3, 4, 5].flatMap(n => laps(n, Array(20).fill(90)));
    expect(buildPaceConsistency(clean, windows)).toHaveLength(5);
    const tyres = buildTyreDegradation([{ driver_number: 1, compound: 'SOFT',
        lap_start: 4, lap_end: 20, stint_number: 2, tyre_age_at_start: 0 }], clean, windows);
    expect(tyres.compounds).toContain('SOFT');
});

it('preserves both Sepang SC periods, direct VSC transition and duplicate deployment semantics', () => {
    const events = controls(sepang);
    const repeated = [...events, events.find(e => e.message === 'VSC DEPLOYED')!];
    expect(buildStatusWindows(repeated, 55)).toEqual([
        { kind: 'SC', start: 9, end: 12 }, { kind: 'VSC', start: 43, end: 44 },
        { kind: 'SC', start: 45, end: 51 },
    ]);
    expect(buildRaceSummary([], repeated)).toMatchObject({ safetyCars: 2, virtualSafetyCars: 1 });
});

it('supports a fresh deployment after restart, a finish without a flag and a flag without a finish', () => {
    const events = controls(monza).filter(e => e.flag !== 'CHEQUERED');
    events.push(safetyCar('SAFETY CAR DEPLOYED', 40, '2026-09-06T14:40:00Z'));
    expect(buildStatusWindows(events, 60).at(-1)).toEqual({ kind: 'SC', start: 40, end: 53 });
    const statuses = (list: RaceControlEvent[]) =>
        buildReplay(laps(1, Array(53).fill(90)), [], [], [], list, new Set()).frames[53].status;
    expect(statuses(events)).toBe('finished');
    expect(statuses(controls(monza).filter(e => e.message !== 'SESSION FINISHED'))).toBe('chequered');
});
