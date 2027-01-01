import { Refused, type Actions } from './refused';
import { type StockRow, type World } from './world';

// Changes in the amounts, by the rules of the database (0002_inventory.sql).

export const now = () => new Date().toISOString();
const text = (v: string | null | undefined) => v?.trim() || null;

type Away = Partial<Pick<StockRow, 'away_since' | 'expected_return_at' | 'away_reason' | 'packing_list_id'>>;

export function put(w: World, item: number, state: number, home: number | null, at: number, quantity: number, away: Away = {}): number {
  const isAway = home !== at;
  const about = isAway
    ? { away_since: home ? away.away_since ?? now() : null, expected_return_at: away.expected_return_at ?? null, away_reason: away.away_reason ?? null, packing_list_id: away.packing_list_id ?? null }
    : { away_since: null, expected_return_at: null, away_reason: null, packing_list_id: null };
  const row = w.stock.find((s) => s.item_id === item && s.state_id === state && s.home_location_id === home && s.location_id === at);
  if (row) {
    row.quantity += quantity;
    if (isAway) Object.assign(row, Object.fromEntries(Object.entries(about).filter(([, v]) => v !== null)));
    return row.id;
  }
  const id = w.nextId++;
  w.stock.push({ id, item_id: item, state_id: state, home_location_id: home, location_id: at, quantity, notes: null, updated_at: now(), ...about });
  return id;
}

export function take(w: World, id: number, quantity: number): StockRow {
  const row = w.stock.find((s) => s.id === id);
  if (!row) throw new Refused('השורה לא נמצאה');
  if (!(quantity > 0)) throw new Refused('כמות חייבת להיות חיובית');
  if (quantity > row.quantity) throw new Refused(`אין מספיק במלאי (יש ${row.quantity})`);
  row.quantity -= quantity;
  if (row.quantity === 0) w.stock = w.stock.filter((s) => s !== row);
  return row;
}

export function log(w: World, action: string, s: Pick<StockRow, 'item_id' | 'state_id'>, quantity: number, from: number | null, to: number | null, note?: string | null, toState = s.state_id) {
  w.log.push({
    id: w.nextId++, at: now(), item_id: s.item_id, action, quantity, from_location_id: from, to_location_id: to, note: text(note),
    from_state_id: s.state_id, to_state_id: toState,
  });
}

/** An empty box or temporary place leaves the lists, unless it is a project or a checklist needs it. */
export function tidy(w: World, id: number) {
  const place = w.places.find((p) => p.id === id);
  const needed = w.boxes.some((b) => b.location_id === id && w.lists.some((l) => l.id === b.list_id && !l.is_template && l.status !== 'unpacked'));
  if (place && place.kind !== 'storage' && !place.is_project && !needed && !w.stock.some((s) => s.location_id === id)) place.active = false;
}

export function move(w: World, id: number, quantity: number, to: number, note?: string | null, away: Away = {}): number {
  const target = w.places.find((p) => p.id === to);
  if (!target?.active) throw new Refused('מקום היעד לא קיים או לא פעיל');
  const s = take(w, id, quantity);
  const given = Object.fromEntries(Object.entries(away).filter(([, v]) => v != null));
  const made = put(w, s.item_id, s.state_id, s.home_location_id, to, quantity, { ...s, ...given });
  log(w, to === s.home_location_id ? 'return' : 'move', s, quantity, s.location_id, to, note);
  tidy(w, s.location_id);
  return made;
}

export function returnHome(w: World, id: number, note?: string | null) {
  const s = w.stock.find((x) => x.id === id);
  if (!s?.home_location_id) throw new Refused('לחלק הזה אין בית');
  if (s.home_location_id !== s.location_id) move(w, id, s.quantity, s.home_location_id, note);
}

export function returnAll(w: World, place: number, note?: string | null) {
  const rows = w.stock.filter((s) => s.location_id === place && s.home_location_id && s.home_location_id !== place);
  for (const s of rows) returnHome(w, s.id, note);
  return rows.length;
}

export const stockActions: Actions = {
  add_stock(w, a) {
    const home = a.p_home ?? (w.homes.some((h) => h.item_id === a.p_item && h.location_id === a.p_location) ? a.p_location : null);
    const state = a.p_state ?? w.states.find((s) => s.is_default)!.id;
    const id = put(w, a.p_item, state, home, a.p_location, a.p_quantity);
    log(w, 'add', { item_id: a.p_item, state_id: state }, a.p_quantity, null, a.p_location, a.p_note);
    return id;
  },
  set_count(w, a) {
    const s = w.stock.find((x) => x.id === a.p_stock);
    if (!s) throw new Refused('השורה לא נמצאה');
    const was = s.quantity;
    if (was === a.p_quantity) return;
    s.quantity = a.p_quantity;
    if (s.quantity === 0) w.stock = w.stock.filter((x) => x !== s);
    log(w, 'count', s, a.p_quantity - was, s.location_id, s.location_id, a.p_note ?? `ספירה: ${was} -> ${a.p_quantity}`);
  },
  change_state(w, a) {
    const s = take(w, a.p_stock, a.p_quantity);
    const id = put(w, s.item_id, a.p_state, s.home_location_id, s.location_id, a.p_quantity, s);
    log(w, 'state_change', s, a.p_quantity, s.location_id, s.location_id, a.p_note, a.p_state);
    return id;
  },
  move_stock: (w, a) => move(w, a.p_stock, a.p_quantity, a.p_to, a.p_note, { expected_return_at: a.p_expected_return, away_reason: a.p_reason }),
  return_home: (w, a) => returnHome(w, a.p_stock, a.p_note),
  return_location_home: (w, a) => returnAll(w, a.p_location, a.p_note),
};

