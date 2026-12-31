import { useDashboardSeason } from '@/hooks/useDashboardSeason';
import { buildDriverProfile } from '@/lib/driverProfile';

export function useDriverProfile(driverNumber: number) {
    const { drivers, rows, races, season, loading, error } = useDashboardSeason();
    const standing = drivers.find((driver) => driver.driverNumber === driverNumber);
    const data = !loading && !error && standing
        ? buildDriverProfile(driverNumber, standing, drivers, rows, races)
        : null;
    return {
        data, season, loading,
        error: error ? 'Failed to load driver profile' :
            !loading && !standing ? `Driver not found in ${season}` : null,
    };
}
