'use client';

import { useTrackOutline } from '@/hooks/useTrackOutline';
import type { SupabaseLapRow } from '@/types/laps';
import type { ReplayFrame } from '@/utils/replay';
import { formatHexColor } from '@/utils/sessions';
import { carsOnTrack, pointAtFraction, type CarOnTrack, type TrackOutline } from '@/utils/trackMap';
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

/** Only the leader is named. The cars behind are too close together for names to stay readable. */
const LABELLED = 1;

export function TrackMapSvg({
    outline,
    cars,
    colorOf,
    labelOf,
}: {
    outline: TrackOutline;
    cars: CarOnTrack[];
    colorOf: (driverNumber: number) => string;
    labelOf: (driverNumber: number) => string;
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
    const pad = unit * 0.1;

    // Put a label above its dot, but never past the edge of the picture.
    const halfText = (text: string) => unit * 0.045 * 0.36 * text.length;
    const labelX = (x: number, text: string) =>
        Math.min(
            Math.max(x, minX - pad * 0.9 + halfText(text)),
            minX + width + pad * 0.9 - halfText(text)
        );
    const labelY = (y: number) => Math.max(y - unit * 0.04, minY - pad * 0.9 + unit * 0.045);

    const path = pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${Math.round(p.x)} ${Math.round(p.y)}`)
        .join(' ');

    // The start/finish line, drawn across the track at the first point.
    const a = pts[0];
    const b = pts[Math.min(4, pts.length - 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (-(b.y - a.y) / len) * unit * 0.03;
    const ny = ((b.x - a.x) / len) * unit * 0.03;

    return (
        <svg
            viewBox={`${minX - pad} ${minY - pad} ${width + pad * 2} ${height + pad * 2}`}
            className='h-auto max-h-80 w-full'
            role='img'
            aria-label='Circuit map with the cars on track'
        >
            <path
                d={path}
                fill='none'
                stroke='#27272a'
                strokeWidth={unit * 0.04}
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
            <line
                x1={a.x - nx}
                y1={a.y - ny}
                x2={a.x + nx}
                y2={a.y + ny}
                stroke='#e4e4e7'
                strokeWidth={unit * 0.012}
            />

            {/* Back of the field first, so the leaders sit on top. */}
            {[...cars]
                .sort((p, q) => q.position - p.position)
                .map((car) => {
                    const at = pointAtFraction(outline, car.fraction);
                    const x = at.x;
                    const y = -at.y;
                    return (
                        <g key={car.driverNumber}>
                            <circle
                                cx={x}
                                cy={y}
                                r={unit * 0.022}
                                fill={colorOf(car.driverNumber)}
                                stroke='#09090b'
                                strokeWidth={unit * 0.007}
                            />
                            {car.position <= LABELLED && (
                                <>
                                    {/* Two layers: a dark outline behind the text, so it reads on any track. */}
                                    <text
                                        x={labelX(x, labelOf(car.driverNumber))}
                                        y={labelY(y)}
                                        textAnchor='middle'
                                        fontSize={unit * 0.045}
                                        fontWeight={700}
                                        fill='#09090b'
                                        stroke='#09090b'
                                        strokeWidth={unit * 0.014}
                                        strokeLinejoin='round'
                                    >
                                        {labelOf(car.driverNumber)}
                                    </text>
                                    <text
                                        x={labelX(x, labelOf(car.driverNumber))}
                                        y={labelY(y)}
                                        textAnchor='middle'
                                        fontSize={unit * 0.045}
                                        fontWeight={700}
                                        fill='#f4f4f5'
                                    >
                                        {labelOf(car.driverNumber)}
                                    </text>
                                </>
                            )}
                        </g>
                    );
                })}
        </svg>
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
                />
            </div>
            <p className='mt-2 px-1 text-[10px] leading-relaxed text-zinc-400'>
                Cars are shown as the leader crosses the line, each as far behind as its gap in
                time. It is an approximation, not a live position.
            </p>
        </div>
    );
}
