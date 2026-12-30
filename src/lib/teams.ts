import type { Team } from './types';

/** The id that lists of teams use for "general": things of no team. */
export const GENERAL = '-';

export const nameOfTeam = (teams: Team[], id: string | null, otherwise = '') => teams.find((t) => t.id === id)?.name ?? otherwise;
