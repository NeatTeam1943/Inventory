import type { ItemSummary, ItemType, Location, PackingList } from '../types';

/** What the examples are chosen from, and what this person may do. */
export interface GuideData {
  can: (perm: string) => boolean;
  items: ItemSummary[];
  itemTypes: ItemType[];
  locations: Location[];
  lists: PackingList[];
}
export interface Step {
  page: string;
  /** what to light up, the first one that is there; when none is (a cabinet was changed, say), the step is shown without it */
  at: string | string[];
  title: string;
  text: string;
}
export interface Chapter { id: string; name: string; about: string; steps: Step[] }
