import { useDashboardSeason } from '@/hooks/useDashboardSeason';
import { buildConstructorComparison } from '@/lib/constructorComparison';

export function useConstructorComparison(teamAName: string | null, teamBName: string | null) {
    const { drivers, teams: allTeams, rows, races, season, selectSeason, loading, error } = useDashboardSeason();
    const teamA = allTeams.find((team) => team.teamName === teamAName);
    const teamB = allTeams.find((team) => team.teamName === teamBName);
    const data = !loading && !error && teamA && teamB
        ? buildConstructorComparison(teamA, teamB, drivers, rows, races)
        : null;
    return { data, allTeams, season, selectSeason, loading, error };
}
