export interface DriverResult {
    position: number | null;
    driverNumber: number;
    gapToLeader: string;
    formattedDuration: string | string[] | null; // string for race/practice, string[] for qualifying
    dnf: boolean;
    dns: boolean;
    dsq: boolean;
}

export interface PitStop {
    driver_number: number;
    lap_number: number;
    date: string;
    lane_duration: number;
    stop_duration: number | null;
}

export interface Stint {
    driver_number: number;
    stint_number: number;
    lap_start: number;
    lap_end: number;
    tyre_age_at_start: number | null;
    compound: string;
}

export interface WeatherSnapshot {
    airTemperature: number | null;
    humidity: number | null;
    pressure: number | null;
    rainfall: number | null;
    trackTemperature: number | null;
    windDirection: number | null;
    windSpeed: number | null;
    date: string | null;
}

export interface RaceControlEvent {
    category: string | null;
    date: string | null;
    driverNumber: number | null;
    flag: string | null;
    lapNumber: number | null;
    message: string | null;
    qualifyingPhase: string | null;
    scope: string | null;
    sector: number | null;
}

export interface StartingGridEntry {
    position: number | null;
    driverNumber: number;
    lapDuration: number | null;
}

export interface RaceResult {
    sessionKey: number;
    meetingKey: number;
    country: string;
    sessionName: string;
    classification: DriverResult[];
    pitStops: PitStop[];
    stints: Stint[];
    weather: WeatherSnapshot[];
    raceControl: RaceControlEvent[];
    startingGrid?: StartingGridEntry[];
}

export interface SupabaseRaceResultRow {
    roster?: import('@/lib/sessionChampionship').DriverLookup;
    session_key: number;
    meeting_key: number;
    country: string;
    session_name: string;
    classification_json: string | DriverResult[];
    pit_stops_json?: string | PitStop[];
    stints_json?: string | Stint[];
    weather_json?: string | WeatherSnapshot[];
    race_control_json?: string | RaceControlEvent[];
    starting_grid_json?: string | StartingGridEntry[];
}
