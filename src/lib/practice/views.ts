import type { Location } from '../types';
import { ME, type LineRow, type World } from './world';

// What the site reads, like the views of the schema inventory_api.

const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
const uniq = (ids: number[]) => [...new Set(ids)];

export const lentOf = (w: World, line: LineRow) =>
  sum(w.loans.filter((l) => l.packing_item_id === line.id && l.item_id === line.item_id && !l.returned_at).map((l) => l.quantity));
export const isStorage = (w: World, id: number | null) => w.places.find((p) => p.id === id)?.kind === 'storage';
export const isUsable = (w: World, state: number) => !!w.states.find((s) => s.id === state)?.counts_as_usable;
/** The box was not ticked when we left, and nothing of it went out. */
export const stayedHome = (w: World, box: World['boxes'][number]) => box.stayed
  && !w.stock.some((s) => s.location_id === box.location_id)
  && !w.lines.some((l) => l.list_id === box.list_id && l.container_location_id === box.location_id && l.quantity - l.missing > lentOf(w, l));

const itemName = (w: World, id: number | null) => w.items.find((i) => i.id === id)?.name ?? '';
const placeOf = (w: World, id: number | null) => w.places.find((p) => p.id === id);
const mayEdit = (w: World) => w.permissions.some((p) => p === 'inventory.edit_all' || p === 'inventory.edit_team');

function summary(w: World) {
  return w.items.map((i) => {
    const rows = w.stock.filter((s) => s.item_id === i.id);
    const total = (fits: (s: (typeof rows)[number], kind?: Location['kind']) => boolean) =>
      sum(rows.filter((s) => fits(s, placeOf(w, s.location_id)?.kind)).map((s) => s.quantity));
    const homes = w.homes.filter((h) => h.item_id === i.id).map((h) => h.location_id);
    const at = uniq(rows.map((s) => s.location_id));
    return {
      id: i.id, name: i.name, item_type_id: i.item_type_id, active: i.active, sku: i.sku, teams: i.teams, unit_weight_g: i.unit_weight_g, next_count_due: null,
      total: total(() => true),
      available: total((s, kind) => isUsable(w, s.state_id) && kind === 'storage'),
      in_use: total((_, kind) => kind === 'temporary'),
      away_competition: total((_, kind) => kind === 'competition'),
      not_usable: total((s) => !isUsable(w, s.state_id)),
      has_overdue: rows.some((s) => isLate(s.expected_return_at)),
      home_codes: homes.map((h) => placeOf(w, h)?.code ?? ''),
      location_ids: uniq([...at, ...homes]), stock_location_ids: at, state_ids: uniq(rows.map((s) => s.state_id)),
    };
  });
}
const isLate = (due: string | null) => due != null && due < new Date().toLocaleDateString('sv');

const views: Record<string, (w: World) => object[]> = {
  me: (w) => w.people.filter((p) => p.id === ME).map((p) => ({ ...p, permissions: w.permissions })),
  people: (w) => w.people,
  permissions: (w) => w.roles,
  teams: (w) => w.teams,
  states: (w) => w.states,
  item_types: (w) => w.types,
  part_templates: () => [],
  settings: () => [{ key: 'area_label', value: 'name' }],
  location_list: (w) => w.places.map((p) => ({
    ...p, has_image: !!w.photos[p.id], thumb: w.photos[p.id] ?? null, next_count_due: null, can_edit: mayEdit(w),
    total_quantity: sum(w.stock.filter((s) => s.location_id === p.id).map((s) => s.quantity)),
  })),
  location_images: (w) => w.places.map((p) => ({ id: p.id, image: w.photos[p.id] ?? null })),
  items: (w) => w.items.map((i) => ({ ...i, can_edit: mayEdit(w), next_count_due: null })),
  item_photos: () => [],
  item_summary: summary,
  item_homes: (w) => w.homes.map((h) => ({ ...h, location_code: placeOf(w, h.location_id)?.code, location_name: placeOf(w, h.location_id)?.name })),
  stock: (w) => w.stock.map((s) => {
    const at = placeOf(w, s.location_id), home = placeOf(w, s.home_location_id), state = w.states.find((x) => x.id === s.state_id)!;
    return {
      ...s, item_name: itemName(w, s.item_id), unit_weight_g: w.items.find((i) => i.id === s.item_id)?.unit_weight_g ?? null,
      state_name: state.name, counts_as_usable: state.counts_as_usable, state_color: state.color,
      location_code: at?.code, location_name: at?.name, location_kind: at?.kind, home_code: home?.code ?? null, home_name: home?.name ?? null,
      is_away: s.home_location_id !== null && s.home_location_id !== s.location_id, is_overdue: isLate(s.expected_return_at),
    };
  }),
  movements: (w) => w.log.map((m) => ({
    ...m, actor: ME, actor_name: w.people[0].full_name, item_name: itemName(w, m.item_id),
    from_code: placeOf(w, m.from_location_id)?.code ?? null, to_code: placeOf(w, m.to_location_id)?.code ?? null,
    from_state: w.states.find((s) => s.id === m.from_state_id)?.name ?? null, to_state: w.states.find((s) => s.id === m.to_state_id)?.name ?? null,
  })),
  packing_lists: (w) => w.lists.map((l) => {
    const lines = w.lines.filter((i) => i.list_id === l.id);
    return { ...l, item_count: lines.length, checked_count: lines.filter((i) => i.checked || i.quantity - i.missing <= lentOf(w, i)).length };
  }),
  packing_items: (w) => w.lines.map((i) => {
    const box = placeOf(w, i.container_location_id);
    const lost = sum(w.losses.filter((l) => l.packing_item_id === i.id && !l.found_at).map((l) => l.quantity));
    return {
      ...i, item_name: itemName(w, i.item_id), source_code: placeOf(w, i.source_location_id)?.code ?? null,
      container_code: box?.code ?? null, container_name: box?.name ?? null, lent: lentOf(w, i), lost: Math.min(i.missing, lost),
    };
  }),
  packing_containers: (w) => w.boxes.map((b) => ({ ...b, stayed: stayedHome(w, b), code: placeOf(w, b.location_id)?.code, name: placeOf(w, b.location_id)?.name })),
  loans: (w) => w.loans.map((l) => ({ ...l, item_name: itemName(w, l.item_id) })),
  borrowed: (w) => w.borrowed,
  losses: (w) => w.losses.map((l) => ({ ...l, item_name: itemName(w, l.item_id) })),
};

export function read(w: World, table: string): Record<string, unknown>[] {
  const view = views[table];
  if (!view) throw new Error(`practice has no "${table}"`);
  return structuredClone(view(w)) as Record<string, unknown>[];   // the page must not share rows with the made-up data
}
