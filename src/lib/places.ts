import type { Location } from './types';

const activeInner = (all: Location[], id: number) => all.filter((l) => l.parent_id === id && l.active);

// this place and every place inside it, at any depth
export function withInner(all: Location[], id: number): Set<number> {
  const out = new Set([id]);
  for (const x of out) for (const l of all) if (l.parent_id === x) out.add(l.id);   // a Set also visits what is added on the way
  return out;
}

// Can parts be put straight into this place? A permanent storage place that is divided
// into areas is only a step on the way to one of them (issue 66). `direct` lists the
// exceptions: places that are already a home of the part.
export function canHold(all: Location[], id: number, direct: number[] = []): boolean {
  const l = all.find((x) => x.id === id);
  return !!l && l.active && (l.kind !== 'storage' || direct.includes(id) || activeInner(all, id).length === 0);
}

// The places to choose from inside `parent` (null = the outer places): each one can
// hold parts or leads to one that can.
export function choices(all: Location[], parent: number | null, exclude: number[], direct: number[]): Location[] {
  const leads = (l: Location): boolean => (!exclude.includes(l.id) && canHold(all, l.id, direct)) || activeInner(all, l.id).some(leads);
  const isOuter = (l: Location) => !all.some((p) => p.id === l.parent_id && p.active);
  return all.filter((l) => l.active && (parent === null ? isOuter(l) : l.parent_id === parent) && leads(l));
}

// from the outer place down to this one
export function pathTo(all: Location[], id: number | null): Location[] {
  const out: Location[] = [];
  for (let l = all.find((x) => x.id === id); l && !out.includes(l); l = all.find((x) => x.id === l!.parent_id && x.active)) out.unshift(l);
  return out;
}

// The photo that shows a place: its own, or else the nearest outer place that has one,
// with the area on that photo that leads to it.
export function photoOf(all: Location[], id: number | null): { place: Location; area: Location | null } | null {
  const path = pathTo(all, id);
  for (let i = path.length - 1; i >= 0; i--) if (path[i].has_image) return { place: path[i], area: path[i + 1] ?? null };
  return null;
}
