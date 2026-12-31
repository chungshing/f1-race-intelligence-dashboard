import { useDashboardSeason } from '@/hooks/useDashboardSeason';
import { buildDriverComparison } from '@/lib/driverComparison';

export function useDriverComparison(driverANumber: number | null, driverBNumber: number | null) {
    const { drivers: allDrivers, rows, races, season, selectSeason, loading, error } = useDashboardSeason();
    const driverA = allDrivers.find((driver) => driver.driverNumber === driverANumber);
    const driverB = allDrivers.find((driver) => driver.driverNumber === driverBNumber);
    const data = !loading && !error && driverA && driverB
        ? buildDriverComparison(driverA, driverB, rows, races)
        : null;
    return { data, allDrivers, season, selectSeason, loading, error };
}
