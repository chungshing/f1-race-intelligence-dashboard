import type { DriverStanding, Team } from '@/types/standing';

export interface SessionDriver {
    session_key: number;
    meeting_key?: number;
    driver_number: number;
    full_name?: string | null;
    team_name?: string | null;
    team_colour?: string | null;
    headshot_url?: string | null;
}

interface Standing {
    session_key: number;
    meeting_key: number;
    position_current: number | null;
    position_start?: number | null;
    points_current: number | null;
    points_start?: number | null;
}

export interface SessionDriverStanding extends Standing {
    driver_number: number;
}

export interface SessionTeamStanding extends Standing {
    team_name: string;
}

export type DriverLookup = Record<number, {
    name: string;
    team: string;
    teamColor: string;
    headshotUrl?: string | null;
}>;

export function mapSessionRoster(sessionKey: number, roster: SessionDriver[]): DriverLookup {
    return Object.fromEntries(roster.filter((driver) => driver.session_key === sessionKey).map((driver) => [
        driver.driver_number,
        {
            name: driver.full_name || `Driver ${driver.driver_number}`,
            team: driver.team_name || 'Unknown',
            teamColor: `#${(driver.team_colour || '999999').replace(/^#/, '')}`,
            headshotUrl: driver.headshot_url ?? null,
        },
    ]));
}

function mapPoints(row: Standing) {
    const position = row.position_current ?? 0;
    const positionStart = row.position_start ?? position;
    const points = row.points_current ?? 0;
    const pointsStart = row.points_start ?? points;
    return { position, positionStart, points, pointsStart, positionsGained: positionStart - position, pointsEarned: points - pointsStart };
}

export function mapSessionChampionship(
    meetingKey: number,
    sessionKey: number,
    driverRows: SessionDriverStanding[],
    teamRows: SessionTeamStanding[],
    roster: SessionDriver[],
    lookup = mapSessionRoster(sessionKey, roster),
): { drivers: DriverStanding[]; teams: Team[]; lookup: DriverLookup } {
    const teamColors = new Map(Object.values(lookup).map(({ team, teamColor }) => [team, teamColor.slice(1)]));
    const belongs = (row: Standing) => row.session_key === sessionKey &&
        row.meeting_key === meetingKey && Number.isFinite(row.position_current) &&
        Number.isFinite(row.points_current);

    return {
        drivers: driverRows.filter(belongs).map((row) => {
            const driver = lookup[row.driver_number];
            return {
                ...mapPoints(row), driverNumber: row.driver_number,
                driverName: driver?.name ?? `Driver ${row.driver_number}`,
                teamName: driver?.team ?? 'Unknown', teamColor: driver?.teamColor.slice(1) ?? '999999',
                headshotUrl: driver?.headshotUrl ?? null,
            };
        }).sort((a, b) => a.position - b.position),
        teams: teamRows.filter(belongs).map((row) => ({
            ...mapPoints(row), teamName: row.team_name, teamColor: teamColors.get(row.team_name) ?? '999999',
        })).sort((a, b) => a.position - b.position),
        lookup,
    };
}

// Standings describe the latest team, not a driver's employer in a past session.
export function sessionTeam(row: { roster?: DriverLookup }, number: number) {
    const info = row.roster?.[number];
    return info?.team && info.team !== 'Unknown' ? info.team : undefined;
}
