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
    /** The constructors' championship started in 1958 */
    team: { name: string; points: number } | null;
}

export interface SeasonStandings {
    season: number;
    round: number;
    drivers: { position: number; name: string; team: string; points: number; wins: number }[];
    constructors: { position: number; name: string; points: number; wins: number }[];
}

const fullName = (d: { givenName: string; familyName: string }) => `${d.givenName} ${d.familyName}`;

/** The champion of every season, newest first. */
export async function fetchSeasonChampions(): Promise<HistoryResult<SeasonChampion[]>> {
    // Sequential on purpose: Jolpica allows only a few requests per second.
    const drivers = await jolpica('/driverStandings/1.json?limit=100');
    if (!drivers) return fail(502, 'Season history unavailable');
    const teams = await jolpica('/constructorStandings/1.json?limit=100');

    const teamBySeason = new Map<number, { name: string; points: number }>();
    for (const list of teams?.MRData.StandingsTable?.StandingsLists ?? []) {
        const top = list.ConstructorStandings?.[0];
        if (top) {
            teamBySeason.set(Number(list.season), {
                name: top.Constructor.name,
                points: Number(top.points),
            });
        }
    }

    const champions: SeasonChampion[] = [];
    for (const list of drivers.MRData.StandingsTable?.StandingsLists ?? []) {
        const top = list.DriverStandings?.[0];
        if (!top) continue;

        const season = Number(list.season);
        champions.push({
            season,
            round: Number(list.round),
            provisional: false,
            driver: {
                name: fullName(top.Driver),
                team: top.Constructors?.[0]?.name ?? '',
                points: Number(top.points),
                wins: Number(top.wins),
            },
            team: teamBySeason.get(season) ?? null,
        });
    }

    champions.sort((a, b) => b.season - a.season);

    // Only the newest season can still be running. It is final once every round has been raced.
    const newest = champions[0];
    if (newest) {
        const rounds = await jolpicaTotal(`/${newest.season}.json?limit=1`);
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
