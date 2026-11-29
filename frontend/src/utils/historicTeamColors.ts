// Team names as Jolpica spells them across eras, mapped to a livery-style colour.
// Order matters: specific names must come before the general ones they contain.
const TEAM_COLORS: [string, string][] = [
    ['racing bulls', '#6692FF'],
    ['toro rosso', '#6692FF'],
    ['alphatauri', '#6692FF'],
    ['rb f1', '#6692FF'],
    ['red bull', '#3671C6'],
    ['ferrari', '#E8002D'],
    ['mercedes', '#27F4D2'],
    ['mclaren', '#FF8000'],
    ['williams', '#64C4FF'],
    ['alpine', '#FF87BC'],
    ['renault', '#FFD800'],
    ['aston martin', '#229971'],
    ['haas', '#B6BABD'],
    ['sauber', '#52E252'],
    ['alfa romeo', '#C92D4B'],
    ['kick', '#52E252'],
    ['racing point', '#F596C8'],
    ['force india', '#F596C8'],
    ['lotus', '#C9A227'],
    ['benetton', '#00A0DE'],
    ['brawn', '#B7E31A'],
    ['jordan', '#F5D100'],
    ['brabham', '#2E7D32'],
    ['maserati', '#B91C1C'],
    ['cooper', '#15803D'],
    ['vanwall', '#166534'],
    ['brm', '#047857'],
    ['matra', '#1D4ED8'],
    ['tyrrell', '#2563EB'],
    ['ligier', '#0EA5E9'],
];

export function historicTeamColor(team: string): string {
    const name = team.toLowerCase();
    return TEAM_COLORS.find(([key]) => name.includes(key))?.[1] ?? '#71717a';
}
