import { useDashboardSeason } from '@/hooks/useDashboardSeason';
import { buildConstructorProfile } from '@/lib/constructorProfile';

export function useConstructorProfile(teamName: string) {
    const { drivers, teams, rows, races, season, loading, error } = useDashboardSeason();
    const team = teams.find((team) => team.teamName === teamName);
    const data = !loading && !error && team
        ? buildConstructorProfile(team, drivers, rows, races)
        : null;
    return {
        data, season, loading,
        error: error ? 'Failed to load constructor profile' :
            !loading && !team ? `Team not found in ${season}` : null,
    };
}
