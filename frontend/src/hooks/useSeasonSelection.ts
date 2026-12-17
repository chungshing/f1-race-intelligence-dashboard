'use client';

import { useSyncExternalStore } from 'react';

export type SeasonYear = 2026 | 2027;

const STORAGE_KEY = 'f1-dashboard-season';
const listeners = new Set<() => void>();

function getSeasonSnapshot(): SeasonYear {
    return window.localStorage.getItem(STORAGE_KEY) === '2027' ? 2027 : 2026;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export const SEASON_OPTIONS: { key: string; label: string }[] = [
    { key: '2026', label: '2026' },
    { key: '2027', label: '2027' },
];

export function useSeasonSelection() {
    const season = useSyncExternalStore(subscribe, getSeasonSnapshot, (): SeasonYear => 2026);

    const selectSeason = (value: string) => {
        if (value !== '2026' && value !== '2027') return;
        window.localStorage.setItem(STORAGE_KEY, value);
        listeners.forEach((listener) => listener());
    };

    return { season, selectSeason };
}
