import type { HistoryResult } from '@/lib/history';
import { jolpica, jolpicaTotal } from '@/lib/jolpica';

const FIRST_SEASON = 1950;

const fail = (status: number, error: string) => ({ ok: false as const, status, error });

export interface SeasonChampion {
    season: number;
    /** Last round included in these standings */
    round: number;
    /** True while the season is still running, so the leader is not yet the champion */
    provisional: boolean;
    driver: { name: string; team: string; points: number; wins: number };
}

export interface SeasonStandings {
    season: number;
    round: number;
    drivers: { position: number; name: string; team: string; points: number; wins: number }[];
    constructors: { position: number; name: string; points: number; wins: number }[];
}

const fullName = (d: { givenName: string; familyName: string }) => `${d.givenName} ${d.familyName}`;

/**
 * The champion of each season in one decade, newest first.
 * Jolpica only answers per season, so this makes one request per year (cached for a day).
 */
export async function fetchDecadeChampions(
    decade: number
): Promise<HistoryResult<SeasonChampion[]>> {
    const latest = new Date().getFullYear();
    if (
        !Number.isInteger(decade) ||
        decade % 10 !== 0 ||
        decade < FIRST_SEASON ||
        decade > latest
    ) {
        return fail(400, 'decade must be a multiple of 10 between 1950 and now');
    }

    const first = Math.max(decade, FIRST_SEASON);
    const last = Math.min(decade + 9, latest);

    const champions: SeasonChampion[] = [];
    // Sequential on purpose: Jolpica allows only a few requests per second.
    for (let year = last; year >= first; year--) {
        const response = await jolpica(`/${year}/driverStandings.json?limit=1`);
        const list = response?.MRData.StandingsTable?.StandingsLists[0];
        const top = list?.DriverStandings?.[0];
        if (!list || !top) continue;

        champions.push({
            season: year,
            round: Number(list.round),
            provisional: false,
            driver: {
                name: fullName(top.Driver),
                team: top.Constructors?.[0]?.name ?? '',
                points: Number(top.points),
                wins: Number(top.wins),
            },
        });
    }

    if (champions.length === 0) return fail(502, 'Season history unavailable');

    // Only the current season can still be running. It is final once every round has been raced.
    const newest = champions[0];
    if (newest.season === latest) {
        const rounds = await jolpicaTotal(`/${latest}.json?limit=1`);
        newest.provisional = rounds === null || newest.round < rounds;
    }

    return { ok: true, data: champions };
}

/** The final standings of one season. */
export async function fetchSeasonStandings(year: number): Promise<HistoryResult<SeasonStandings>> {
    const latest = new Date().getFullYear();
    if (!Number.isInteger(year) || year < FIRST_SEASON || year > latest) {
        return fail(400, `year must be between ${FIRST_SEASON} and ${latest}`);
    }

    const drivers = await jolpica(`/${year}/driverStandings.json?limit=100`);
    const list = drivers?.MRData.StandingsTable?.StandingsLists[0];
    if (!list) return fail(404, 'No standings for this season');

    const teams = await jolpica(`/${year}/constructorStandings.json?limit=100`);
    const teamList = teams?.MRData.StandingsTable?.StandingsLists[0];

    return {
        ok: true,
        data: {
            season: year,
            round: Number(list.round),
            drivers: (list.DriverStandings ?? []).map((d) => ({
                position: Number(d.position),
                name: fullName(d.Driver),
                team: d.Constructors?.[0]?.name ?? '',
                points: Number(d.points),
                wins: Number(d.wins),
            })),
            constructors: (teamList?.ConstructorStandings ?? []).map((t) => ({
                position: Number(t.position),
                name: t.Constructor.name,
                points: Number(t.points),
                wins: Number(t.wins),
            })),
        },
    };
}
