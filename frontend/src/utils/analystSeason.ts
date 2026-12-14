export interface DriverSeasonRound {
    qualifying?: number | string | null;
    sprint?: number | string | null;
    race?: number | string | null;
}

export function summarizeDriverSeason(rounds: DriverSeasonRound[]) {
    return rounds.reduce(
        (summary, round) => {
            if (round.race === 1) summary.wins++;
            if (typeof round.race === 'number' && round.race <= 3) summary.podiums++;
            if (round.qualifying === 1) summary.poles++;
            if (['DNF', 'DNS', 'DSQ'].includes(String(round.race))) summary.nonFinishes++;
            return summary;
        },
        { wins: 0, podiums: 0, poles: 0, nonFinishes: 0 }
    );
}
