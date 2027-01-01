import type { Location } from './types';

/** The areas right inside a place. */
export const areasOf = (all: Location[], id: number) => all.filter((l) => l.parent_id === id && l.active);

/** Filled by lending parts to another team, not by hand. */
export const isLoanPlace = (l: Location) => l.name.startsWith('השאלה: ');

// this place and every place inside it, at any depth
export function withInner(all: Pick<Location, 'id' | 'parent_id'>[], id: number): Set<number> {
  const out = new Set([id]);
  for (const x of out) for (const l of all) if (l.parent_id === x) out.add(l.id);   // a Set also visits what is added on the way
  return out;
}

export const byName = (a: Location, b: Location) => a.name.localeCompare(b.name, 'he', { numeric: true });

// `options` as a tree: each one under the nearest place around it that is an option too.
export function placeTree(all: Location[], options: Location[]) {
  const ids = new Set(options.map((l) => l.id));
  const path = (id: number) => pathTo(all, id).filter((l) => ids.has(l.id));
  const outer = new Map(options.map((l) => [l.id, path(l.id).slice(-2, -1)[0]?.id]));
  return {
    main: options.filter((l) => outer.get(l.id) === undefined),
    inside: (id: number) => options.filter((l) => outer.get(l.id) === id),
    path,
  };
}

// The places that are not inside another one.
const mainPlaces = (all: Location[]) => all.filter((l) => l.active && !all.some((p) => p.id === l.parent_id && p.active));

// Can parts be put straight into this place? A place that is divided into areas can be
// picked as a whole too: the area is optional.
export const canHold = (all: Location[], id: number, exclude: number[] = []) =>
  !exclude.includes(id) && all.some((l) => l.id === id && l.active);

// The places to choose from inside `parent` (null = the main places): each one can
// hold parts or leads to one that can.
export function choices(all: Location[], parent: number | null, exclude: number[]): Location[] {
  const leads = (l: Location): boolean => canHold(all, l.id, exclude) || areasOf(all, l.id).some(leads);
  return (parent === null ? mainPlaces(all) : areasOf(all, parent).sort(byName)).filter(leads);
}

// from the outer place down to this one
export function pathTo(all: Location[], id: number | null): Location[] {
  const out: Location[] = [];
  for (let l = all.find((x) => x.id === id); l && !out.includes(l); l = all.find((x) => x.id === l!.parent_id && x.active)) out.unshift(l);
  return out;
}

/** Where to look for a part: where it is now, or its homes when there is none of it at all (issue 153). */
export const whereToLook = (part: { stock_location_ids: number[]; location_ids: number[] }) =>
  (part.stock_location_ids.length ? part.stock_location_ids : part.location_ids);

// The photo that shows a place: its own, or else the nearest outer place that has one,
// with the area on that photo that leads to it.
export function photoOf(all: Location[], id: number | null): { place: Location; area: Location | null } | null {
  const path = pathTo(all, id);
  for (let i = path.length - 1; i >= 0; i--) if (path[i].has_image) return { place: path[i], area: path[i + 1] ?? null };
  return null;
}
