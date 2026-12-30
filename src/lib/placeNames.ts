import type { Location } from './types';

// Place names for display. Codes are an internal detail (issue 27): people see
// names, and an area shows its parent first ("ארון חשמל › מדף עליון").
let places = new Map<number, Location>();
let byCode = new Map<string, Location>();

export function setPlaces(all: Location[]) {
  places = new Map(all.map((l) => [l.id, l]));
  byCode = new Map(all.map((l) => [l.code, l]));
}

export function placeName(place: number | Location | null | undefined, fallback = ''): string {
  const l = typeof place === 'number' ? places.get(place) : place ?? undefined;
  if (!l) return fallback;
  const parent = l.parent_id ? places.get(l.parent_id) : undefined;
  return parent && parent.id !== l.id ? `${placeName(parent)} › ${l.name}` : l.name;
}

export const placeNameByCode = (code: string) => placeName(byCode.get(code), code);
