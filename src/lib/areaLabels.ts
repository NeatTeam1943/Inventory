import { api } from './api';
import { pathTo, withInner } from './places';
import { useLoad, useSession } from './session';
import type { AreaLabel, ItemSummary, Location } from './types';

// What is written on an area on a photo: its name, or the parts that are in it (issue 95).
export type PartPlaces = Pick<ItemSummary, 'name' | 'stock_location_ids'>;

// The area's own choice, or else the nearest place around it that has one. The general
// choice is only about permanent storage: elsewhere areas show their names.
export function labelOf(all: Location[], general: AreaLabel, area: Location): AreaLabel {
  const own = pathTo(all, area.id).reverse().find((l) => l.area_label)?.area_label;
  return own ?? (area.kind === 'storage' ? general : 'name');
}

// An empty area has no label, only its frame. Until the parts are loaded it shows the name.
export function areaMark(all: Location[], general: AreaLabel, area: Location, parts: PartPlaces[] | undefined): { label: string; title: string; content: boolean } {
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
