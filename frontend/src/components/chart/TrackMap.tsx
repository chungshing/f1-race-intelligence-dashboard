'use client';

import { useTrackOutline } from '@/hooks/useTrackOutline';
import type { SupabaseLapRow } from '@/types/laps';
import type { ReplayFrame } from '@/utils/replay';
import { formatHexColor } from '@/utils/sessions';
import {
    carsOnTrack,
    layoutLabels,
    pointAtFraction,
    readableOn,
    type CarOnTrack,
    type TrackOutline,
} from '@/utils/trackMap';
import { useMemo } from 'react';

interface Lookup {
    name: string;
    team: string;
    teamColor: string;
}

interface Props {
    sessionKey: number;
    rawLaps: SupabaseLapRow[];
    frame: ReplayFrame;
    lookup: Record<number, Lookup>;
    label: (driverNumber: number) => string;
}

/** How many of the leading cars get a name tag. The rest are identified by hovering. */
const NAMED = 3;

export function TrackMapSvg({
    outline,
    cars,
    colorOf,
    labelOf,
    describe,
}: {
    outline: TrackOutline;
    cars: CarOnTrack[];
    colorOf: (driverNumber: number) => string;
    labelOf: (driverNumber: number) => string;
    describe: (driverNumber: number) => string;
}) {
    // The feed's y axis points up and an SVG's points down, so flip it to keep the shape the right way round.
    const pts = outline.points.map((p) => ({ x: p.x, y: -p.y }));
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const width = Math.max(...xs) - minX;
    const height = Math.max(...ys) - minY;
    const unit = Math.max(width, height) || 1;
    const pad = unit * 0.18;

    const bounds = {
        minX: minX - pad * 0.95,
        minY: minY - pad * 0.95,
        maxX: minX + width + pad * 0.95,
        maxY: minY + height + pad * 0.95,
    };

    const path = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${Math.round(p.x)} ${Math.round(p.y)}`)
        .join(' ');

    // Arrows along the track, pointing the way the cars go.
    const every = Math.max(8, Math.floor(pts.length / 14));
    const arrowSize = unit * 0.02;
    const arrows: string[] = [];
    for (let i = every; i < pts.length - 2; i += every) {
        const from = pts[i - 2];
        const to = pts[i + 2];
        const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
        const dx = (to.x - from.x) / len;
        const dy = (to.y - from.y) / len;
        const { x, y } = pts[i];
        arrows.push(
            [
                [x + dx * arrowSize, y + dy * arrowSize],
                [
                    x - dx * arrowSize * 0.7 - dy * arrowSize * 0.8,
                    y - dy * arrowSize * 0.7 + dx * arrowSize * 0.8,
                ],
                [
                    x - dx * arrowSize * 0.7 + dy * arrowSize * 0.8,
                    y - dy * arrowSize * 0.7 - dx * arrowSize * 0.8,
                ],
            ]
                .map(([px, py]) => `${px.toFixed(0)},${py.toFixed(0)}`)
                .join(' ')
        );
    }

    // The start/finish line, drawn across the track at the first point. It reaches well past the
    // track edges, so it stays visible even when the leader sits on top of it.
    const a = pts[0];
    const b = pts[Math.min(4, pts.length - 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const half = unit * 0.075;
    const centre = { x: minX + width / 2, y: minY + height / 2 };
    const outward = (a.x - centre.x) * nx + (a.y - centre.y) * ny >= 0 ? 1 : -1;

    const sfText = 'START / FINISH';
    const sfFont = unit * 0.034;
    const sfHalfWidth = sfFont * 0.62 * sfText.length * 0.5;
    const sfX = Math.min(
        Math.max(a.x + nx * outward * (half + unit * 0.02), bounds.minX + sfHalfWidth),
        bounds.maxX - sfHalfWidth
    );
    const sfY = Math.min(
        Math.max(a.y + ny * outward * (half + unit * 0.06), bounds.minY + sfFont),
        bounds.maxY
    );
    const sfBox = {
        l: sfX - sfHalfWidth,
        r: sfX + sfHalfWidth,
        t: sfY - sfFont,
        b: sfY + sfFont * 0.2,
    };

    // Where each car sits. Neighbours are nudged to opposite sides of the track, like a grid,
    // so cars a second apart do not sit on top of each other.
    const dotRadius = unit * 0.024;
    const ordered = [...cars].sort((p, q) => p.position - q.position);
    const spots = ordered.map((car) => {
        const here = pointAtFraction(outline, car.fraction);
        const next = pointAtFraction(outline, car.fraction + 0.003);
        const dx = next.x - here.x;
        const dy = -(next.y - here.y);
        const l = Math.hypot(dx, dy) || 1;
        const side = (car.position % 2 === 0 ? -1 : 1) * unit * 0.014;
        const shiftX = (-dy / l) * side;
        return { car, x: here.x + shiftX, y: -here.y + (dx / l) * side, shiftX };
    });

    const tagFont = unit * 0.036;
    const tagText = (n: number, position: number) => `P${position} ${labelOf(n)}`;
    const tags = layoutLabels(
        spots
            .filter((s) => s.car.position <= NAMED)
            .map((s) => ({
                id: s.car.driverNumber,
                x: s.x,
                y: s.y,
                text: tagText(s.car.driverNumber, s.car.position),
                prefer: (s.shiftX < 0 ? -1 : 1) as -1 | 1,
            })),
        tagFont,
        dotRadius,
        bounds,
        [sfBox]
    );
    const spotOf = new Map(spots.map((s) => [s.car.driverNumber, s]));

    return (
        <svg
            viewBox={`${bounds.minX} ${bounds.minY} ${bounds.maxX - bounds.minX} ${bounds.maxY - bounds.minY}`}
            className='h-auto max-h-104 w-full'
            role='img'
            aria-label='Circuit map with the cars on track'
        >
            <path
                d={path}
                fill='none'
                stroke='#27272a'
                strokeWidth={unit * 0.05}
                strokeLinecap='round'
                strokeLinejoin='round'
            />
            <path
                d={path}
                fill='none'
                stroke='#52525b'
                strokeWidth={unit * 0.012}
                strokeLinecap='round'
                strokeLinejoin='round'
            />
            {arrows.map((points, i) => (
                <polygon key={i} points={points} fill='#a1a1aa' opacity={0.8} />
            ))}

            {/* Start/finish: a white bar with black blocks over it makes a chequered strip. */}
            <line
                x1={a.x - nx * half}
                y1={a.y - ny * half}
                x2={a.x + nx * half}
                y2={a.y + ny * half}
                stroke='#fafafa'
                strokeWidth={unit * 0.018}
            />
            <line
                x1={a.x - nx * half}
                y1={a.y - ny * half}
                x2={a.x + nx * half}
                y2={a.y + ny * half}
                stroke='#09090b'
                strokeWidth={unit * 0.018}
                strokeDasharray={`${unit * 0.015} ${unit * 0.015}`}
            />
            {/* Thin lines from each name tag to its car. */}
            {tags.map((tag) => {
                const spot = spotOf.get(tag.id);
                if (!spot) return null;
                return (
                    <line
                        key={tag.id}
                        x1={spot.x}
                        y1={spot.y}
                        x2={tag.x}
                        y2={tag.y - tagFont * 0.35}
                        stroke='#a1a1aa'
                        strokeWidth={unit * 0.004}
                    />
                );
            })}

            <text
                x={sfX}
                y={sfY}
                textAnchor='middle'
                fontSize={sfFont}
                fontWeight={700}
                fill='#09090b'
                stroke='#09090b'
                strokeWidth={unit * 0.012}
                strokeLinejoin='round'
            >
                {sfText}
            </text>
            <text
                x={sfX}
                y={sfY}
                textAnchor='middle'
                fontSize={sfFont}
                fontWeight={700}
                fill='#e4e4e7'
            >
                {sfText}
            </text>

            {/* Back of the field first, so the leaders sit on top. */}
            {[...spots].reverse().map(({ car, x, y }) => {
                const colour = colorOf(car.driverNumber);
                const leader = car.position === 1;
                return (
                    <g key={car.driverNumber}>
                        <title>{describe(car.driverNumber)}</title>
                        <circle
                            cx={x}
                            cy={y}
                            r={dotRadius}
                            fill={colour}
                            stroke={leader ? '#fafafa' : '#09090b'}
                            strokeWidth={unit * (leader ? 0.01 : 0.006)}
                        />
                        <text
                            x={x}
                            y={y}
                            textAnchor='middle'
                            dominantBaseline='central'
                            fontSize={unit * (car.position > 9 ? 0.024 : 0.03)}
                            fontWeight={800}
                            fill={readableOn(colour)}
                            style={{ pointerEvents: 'none' }}
                        >
                            {car.position}
                        </text>
                    </g>
                );
            })}

            {/* Name tags for the leaders, drawn last so nothing covers them. */}
            {tags.map((tag) => {
                const spot = spotOf.get(tag.id);
                const text = spot ? tagText(tag.id, spot.car.position) : labelOf(tag.id);
                return (
                    <g key={tag.id}>
                        <text
                            x={tag.x}
                            y={tag.y}
                            textAnchor='middle'
                            fontSize={tagFont}
                            fontWeight={800}
                            fill='#09090b'
                            stroke='#09090b'
                            strokeWidth={unit * 0.014}
                            strokeLinejoin='round'
                        >
                            {text}
                        </text>
                        <text
                            x={tag.x}
                            y={tag.y}
                            textAnchor='middle'
                            fontSize={tagFont}
                            fontWeight={800}
                            fill='#fafafa'
                        >
                            {text}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}

function LegendItem({ children, label }: { children: React.ReactNode; label: string }) {
    return (
        <span className='flex items-center gap-1.5'>
            {children}
            {label}
        </span>
    );
}

export function TrackMap({ sessionKey, rawLaps, frame, lookup, label }: Props) {
    const { outline, referenceSeconds, loading } = useTrackOutline(sessionKey, rawLaps);

    const lapSeconds =
        frame.drivers.find((d) => d.position === 1)?.lastLap ?? referenceSeconds ?? 0;
    const cars = useMemo(() => carsOnTrack(frame, lapSeconds), [frame, lapSeconds]);

    if (loading) {
        return (
            <div className='h-64 animate-pulse rounded-xl border border-zinc-900 bg-zinc-900/40' />
        );
    }
    // No position data for this race, so there is no map to show.
    if (!outline) return null;

    const describe = (n: number) => {
        const position = frame.drivers.find((d) => d.driverNumber === n)?.position;
        const who = lookup[n];
        return `${position ? `P${position} ` : ''}${who?.name ?? `Driver ${n}`}${who?.team ? ` (${who.team})` : ''}`;
    };

    return (
        <div className='min-w-0'>
            <p className='mb-2 px-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400'>
                Track
            </p>
            <div className='rounded-xl border border-zinc-900 bg-zinc-950/60 p-3'>
                <TrackMapSvg
                    outline={outline}
                    cars={cars}
                    colorOf={(n) => formatHexColor(lookup[n]?.teamColor ?? '#71717a')}
                    labelOf={label}
                    describe={describe}
                />
                <div className='mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-zinc-900 pt-3 text-[11px] text-zinc-400'>
                    <LegendItem label='Race position, team colour'>
                        <span className='flex h-4 w-4 items-center justify-center rounded-full bg-zinc-500 text-[9px] font-extrabold text-zinc-950'>
                            1
                        </span>
                    </LegendItem>
                    <LegendItem label='Start / finish line'>
                        <span
                            className='h-3 w-4 border border-zinc-700'
                            style={{
                                backgroundImage:
                                    'repeating-linear-gradient(90deg,#fafafa 0 3px,#09090b 3px 6px)',
                            }}
                        />
                    </LegendItem>
                    <LegendItem label='Direction of travel'>
                        <span className='text-zinc-300'>▶</span>
                    </LegendItem>
                </div>
            </div>
            <p className='mt-2 px-1 text-[10px] leading-relaxed text-zinc-400'>
                Hover a dot to see the driver. Cars are shown as the leader crosses the line, each
                as far behind as its gap in time, so positions are an approximation.
            </p>
        </div>
    );
}
