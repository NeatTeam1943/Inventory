import type { ItemSummary } from '../../lib/types';

// What the list can be limited to (issue 138). A part whose units are split shows up under each status that some of them have.

export type PartStatus = 'available' | 'in_use' | 'faulty' | 'none';

export const partStatusLabel: Record<PartStatus, string> = { available: 'זמין', in_use: 'בשימוש', faulty: 'תקול', none: 'אין במלאי' };
export const PART_STATUSES = Object.keys(partStatusLabel) as PartStatus[];

/** How many are in use. What is packed for a competition is in use too, exactly like on a robot. */
export const inUse = (p: ItemSummary) => Number(p.in_use) + Number(p.away_competition);

const fits: Record<PartStatus, (p: ItemSummary) => boolean> = {
  available: (p) => Number(p.available) > 0,
  in_use: (p) => inUse(p) > 0,
  faulty: (p) => Number(p.not_usable) > 0,
  none: (p) => Number(p.total) === 0,
};
export const hasStatus = (p: ItemSummary, status: PartStatus) => fits[status](p);
