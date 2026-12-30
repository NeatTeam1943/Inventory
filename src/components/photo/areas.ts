import type { Rect } from '../../lib/types';

/** One of the places inside a place, while they are marked on its photo. Without an `id` it is new. */
export interface Area { key: string; id?: number; name: string; rect: Rect | null }

/** The name of a new area, until someone writes another one. */
export const areaName = (n: number) => `אזור ${n}`;
