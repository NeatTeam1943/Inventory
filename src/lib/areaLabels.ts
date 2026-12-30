import { api } from './api';
import { pathTo, withInner } from './places';
import { useSession } from './session';
import type { AreaLabel, ItemSummary, Kind, Location } from './types';
import { useLoad } from './useLoad';

// What is written on an area on a photo: its name, or the parts that are in it (issue 95).
export type PartPlaces = Pick<ItemSummary, 'name' | 'stock_location_ids'>;

// The nearest choice, from this place outwards.
const chosenAt = (all: Location[], id: number | null) => pathTo(all, id).reverse().find((l) => l.area_label)?.area_label;

/** What an area shows when it has no choice of its own: like the places around it, or else the
 *  general choice, which is only about permanent storage: elsewhere areas show their names. */
export const inheritedLabel = (all: Location[], general: AreaLabel, parentId: number | null, kind: Kind | undefined): AreaLabel =>
  chosenAt(all, parentId) ?? (kind === 'storage' ? general : 'name');

export const labelOf = (all: Location[], general: AreaLabel, area: Location): AreaLabel =>
  inheritedLabel(all, general, area.id, area.kind);

export interface AreaText { label: string; title: string; content: boolean }

// An empty area has no label, only its frame. Until the parts are loaded it shows the name.
export function areaMark(all: Location[], general: AreaLabel, area: Location, parts: PartPlaces[] | undefined): AreaText {
  if (!parts || labelOf(all, general, area) === 'name') return { label: area.name, title: area.name, content: false };
  const inside = withInner(all, area.id);
  const names = [...new Set(parts.filter((p) => p.stock_location_ids.some((l) => inside.has(l))).map((p) => p.name))]
    .sort((a, b) => a.localeCompare(b, 'he', { numeric: true }));
  return { label: names.join(', '), title: `${area.name}: ${names.join(', ') || 'ריק'}`, content: true };
}

// For windows that have no list of parts of their own; asks for it only when an area needs it.
export function useAreaMark(areas: Location[]) {
  const { locations, areaLabel } = useSession();
  const needed = areas.some((l) => labelOf(locations, areaLabel, l) === 'content');
  const parts = useLoad(() => (needed ? api.summary() : Promise.resolve(undefined)), [needed], needed ? 'summary' : undefined);
  return (area: Location) => areaMark(locations, areaLabel, area, parts.data);
}
