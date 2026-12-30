import { isLoanPlace, pathTo } from '../places';
import type { ItemSummary, Location } from '../types';
import type { GuideData } from './types';

// Chosen again each time the guide opens, from what there is then: no part or place is fixed here.
// Without a fitting example its steps are left out.
export function chooseExamples({ can, items, itemTypes, locations, lists }: GuideData) {
  const place = (id: number) => locations.find((l) => l.id === id);
  const stored = (r: ItemSummary) => r.stock_location_ids.map(place).find((l) => l?.active && l.kind === 'storage');
  const free = (r: ItemSummary) => itemTypes.find((t) => t.id === r.item_type_id)?.quantity_mode === 'free_edit';
  // the best example: one whose amount everyone may change, in a cabinet with a photo, some of it in use
  const score = (r: ItemSummary) => (free(r) ? 4 : 0) + (stored(r)?.has_image ? 2 : 0) + (Number(r.in_use) > 0 ? 1 : 0);
  const item = items.filter((r) => r.active && Number(r.available) > 0 && stored(r)).sort((a, b) => score(b) - score(a))[0];
  const inside = (l: Location) => locations.filter((x) => pathTo(locations, x.id).includes(l)).reduce((n, x) => n + Number(x.total_quantity), 0);
  return {
    item,
    mayAdd: item && (free(item) || can('inventory.edit_all')),
    cabinet: item && pathTo(locations, stored(item)!.id)[0],
    outside: locations.find((l) => l.active && l.kind === 'temporary' && !l.parent_id && !isLoanPlace(l) && inside(l) > 0),
    marked: locations.find((l) => l.active && l.kind === 'storage' && l.can_edit && l.has_image && !l.parent_id),
    list: lists.filter((l) => !l.is_template && l.kind === 'event' && l.item_count > 0)
      .sort((a, b) => Number(a.status === 'unpacked') - Number(b.status === 'unpacked'))[0],
  };
}

export type Examples = ReturnType<typeof chooseExamples>;
