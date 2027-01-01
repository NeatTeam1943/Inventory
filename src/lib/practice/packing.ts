import { withInner } from '../places';
import type { PackingStatus } from '../types';
import { Refused, type Actions } from './refused';
import { log, move, now, returnAll, take, tidy } from './stock';
import { isStorage, isUsable, lentOf, stayedHome } from './views';
import type { LineRow, World } from './world';

// Checklists, by the rules of the database (0016, 0020, 0021, 0022 and 0025). Only what the guide shows.

const listOf = (w: World, id: number) => {
  const list = w.lists.find((l) => l.id === id);
  if (!list) throw new Refused('הרשימה לא נמצאה');
  return list;
};
const lineOf = (w: World, id: number) => {
  const line = w.lines.find((l) => l.id === id);
  if (!line) throw new Refused('הפריט לא נמצא');
  return line;
};
const linesOf = (w: World, list: number) => w.lines.filter((l) => l.list_id === list);
const boxesOf = (w: World, list: number) => w.boxes.filter((b) => b.list_id === list);
const waitsFor = (w: World, l: LineRow) => l.quantity - l.missing - lentOf(w, l);
const LOCKED: PackingStatus[] = ['packed_out', 'packed_home', 'unpacked'];

/** Moves up to `quantity` units, row after row, and tells how many were missing. */
function moveSome(w: World, rows: World['stock'], quantity: number, to: number | null, note: string, about = {}): number {
  let left = quantity;
  for (const s of [...rows]) {
    if (left <= 0) break;
    const part = Math.min(left, s.quantity);
    const target = to ?? s.home_location_id;
    if (target === null) continue;
    left -= part;
    move(w, s.id, part, target, note, about);
  }
  return left;
}

function packLine(w: World, line: LineRow, force: boolean): boolean {
  const list = listOf(w, line.list_id);
  if (line.container_location_id === null) throw new Refused('בהדגמה אורזים רק לתוך ארגז');
  const wanted = line.quantity - lentOf(w, line);
  const cabinet = line.source_location_id && withInner(w.places, line.source_location_id);   // with its drawers
  const from = w.stock.filter((s) => s.item_id === line.item_id && isUsable(w, s.state_id)
    && (cabinet ? cabinet.has(s.location_id) : isStorage(w, s.location_id)));
  const short = Math.max(0, wanted - from.reduce((n, s) => n + s.quantity, 0));
  if (short > 0 && !force) throw new Refused(`אין מספיק במקום המקור (חסרים ${short})`, `short:${short}`);
  line.missing = short;
  if (short === wanted) return false;
  moveSome(w, from, wanted - short, line.container_location_id, `אריזה: ${list.name}`,
    { expected_return_at: list.return_date ?? list.event_date, away_reason: list.name, packing_list_id: list.id });
  return true;
}

function lend(w: World, line: LineRow, a: { quantity: number; borrower: string; note: string | null }): number {
  if (a.quantity > waitsFor(w, line)) throw new Refused(`בשורה הזו נשארו רק ${waitsFor(w, line)}`);
  const name = `השאלה: ${a.borrower.trim()}`;
  let place = w.places.find((p) => p.name === name);
  if (!place) {
    place = { ...w.places.find((p) => p.kind === 'temporary')!, id: w.nextId++, name, is_project: false };
    place.code = `P${place.id}`;
    w.places.push(place);
  }
  place.active = true;
  const near = (s: World['stock'][number]) => Number(s.location_id !== line.container_location_id);
  const from = w.stock.filter((s) => s.item_id === line.item_id && isUsable(w, s.state_id) && (s.location_id === line.container_location_id || isStorage(w, s.location_id)))
    .sort((x, y) => near(x) - near(y));
  moveSome(w, from, a.quantity, place.id, name, { away_reason: name, packing_list_id: line.list_id });
  const id = w.nextId++;
  w.loans.push({
    id, list_id: line.list_id, item_id: line.item_id, quantity: a.quantity, borrower: a.borrower.trim(), note: a.note,
    lent_at: now(), returned_at: null, packing_item_id: line.id, location_id: place.id,
  });
  return id;
}

export const packingActions: Actions = {
  copy_packing_list(w, a) {
    const id = w.nextId++;
    w.lists.push({ id, name: a.p_name, event_date: a.p_event_date, return_date: a.p_return_date, is_template: false, kind: 'event', status: 'packing_out', status_changed_at: null });
    for (const b of boxesOf(w, a.p_from)) {
      w.boxes.push({ list_id: id, location_id: b.location_id, checked: false, stayed: false });
      w.places.find((p) => p.id === b.location_id)!.active = true;
    }
    for (const l of linesOf(w, a.p_from)) w.lines.push({ ...l, id: w.nextId++, list_id: id, checked: false, checked_at: null, missing: 0 });
    return id;
  },
  save_packing_item(w, a) {
    const id = w.nextId++;
    w.lines.push({
      id, list_id: a.p_list, item_id: a.p_item, quantity: a.p_quantity, source_location_id: a.p_source, container_location_id: a.p_container,
      cell: a.p_cell, checked: false, checked_at: null, missing: 0,
    });
    return id;
  },
  set_packing_check(w, a) {
    const line = lineOf(w, a.p_id), list = listOf(w, line.list_id);
    if (LOCKED.includes(list.status)) throw new Refused('הרשימה נעולה');
    if (line.checked === a.p_checked) return;
    const inBox = w.stock.filter((s) => s.item_id === line.item_id && s.location_id === line.container_location_id && s.packing_list_id === list.id);
    if (list.status === 'packing_out') {
      if (!a.p_checked) moveSome(w, inBox, line.quantity, line.source_location_id, `ביטול אריזה: ${list.name}`);
      else if (!packLine(w, line, !!a.p_force)) return;   // nothing to take: the line is skipped, not packed
    } else if (list.status === 'unpacking') {
      if (!a.p_checked) throw new Refused('בהדגמה אי אפשר לבטל פריקה');
      moveSome(w, inBox, line.quantity, null, `פריקה: ${list.name}`);
    }
    line.checked = a.p_checked;
    line.checked_at = a.p_checked ? now() : null;
  },
  set_container_check(w, a) {
    const box = boxesOf(w, a.p_list).find((b) => b.location_id === a.p_location);
    if (!box) throw new Refused('הארגז לא שייך לרשימה');
    const open = linesOf(w, a.p_list).filter((l) => l.container_location_id === a.p_location && !l.checked);
    if (a.p_checked && !a.p_force && open.some((l) => waitsFor(w, l) > 0)) throw new Refused('יש בארגז פריטים שעוד לא סומנו');
    box.checked = a.p_checked;
    if (listOf(w, a.p_list).status === 'packing_out') for (const l of open) l.missing = a.p_checked ? Math.max(l.quantity - lentOf(w, l), 0) : 0;
  },
  set_packing_status(w, a) {
    const list = listOf(w, a.p_list), was = list.status, to = a.p_status as PackingStatus;
    const lines = linesOf(w, list.id), boxes = boxesOf(w, list.id);
    if (to === 'packed_out' || to === 'packed_home' || was === 'unpacking') {
      const isOpen = lines.some((l) => !l.checked && waitsFor(w, l) > 0) || boxes.some((b) => !b.checked && !stayedHome(w, b));
      if (isOpen && !a.p_force) throw new Refused('עוד לא הכל מסומן');
    }
    if (to === 'packed_out') {   // leaving without them, so nobody looks for them on the way home
      for (const l of lines) if (!l.checked) l.missing = Math.max(l.quantity - lentOf(w, l), 0);
      for (const b of boxes) b.stayed = !b.checked;
      for (const b of boxes) b.stayed = stayedHome(w, b);
    }
    if (to === 'packing_out') for (const b of boxes) b.stayed = false;
    if ((was === 'packed_out' && to === 'packing_home') || (was === 'packed_home' && to === 'unpacking')) {
      for (const l of lines) { l.checked = false; l.checked_at = null; }
      for (const b of boxes) b.checked = false;
    }
    list.status = to;
    list.status_changed_at = now();
    if (to === 'unpacked') for (const b of boxes) { returnAll(w, b.location_id, `פריקה: ${list.name}`); tidy(w, b.location_id); }
  },
  lend_line: (w, a) => lend(w, lineOf(w, a.p_line), { quantity: a.p_quantity, borrower: a.p_borrower, note: a.p_note }),
  return_loan(w, a) {
    const loan = w.loans.find((l) => l.id === a.p_id && !l.returned_at);
    if (!loan) throw new Refused('ההשאלה לא נמצאה או כבר הוחזרה');
    loan.returned_at = now();
    const line = w.lines.find((l) => l.id === loan.packing_item_id);
    moveSome(w, w.stock.filter((s) => s.item_id === loan.item_id && s.location_id === loan.location_id), loan.quantity,
      line?.container_location_id ?? null, `חזר מהשאלה: ${loan.borrower}`);
  },
  borrow(w, a) {
    const id = w.nextId++;
    w.borrowed.push({
      id, list_id: a.p_list, item_id: w.items.find((i) => i.name === a.p_item_name.trim())?.id ?? null, item_name: a.p_item_name.trim(),
      quantity: a.p_quantity, lender: a.p_lender.trim(), note: a.p_note, borrowed_at: now(), returned_at: null,
    });
    return id;
  },
  return_borrowed(w, a) {
    const row = w.borrowed.find((b) => b.id === a.p_id && !b.returned_at);
    if (!row) throw new Refused('לא נמצא, או שכבר הוחזר');
    row.returned_at = now();
  },
  mark_lost(w, a) {
    const line = lineOf(w, a.p_line), list = listOf(w, line.list_id);
    if (a.p_quantity > waitsFor(w, line)) throw new Refused(`בשורה הזו נשארו רק ${waitsFor(w, line)}`);
    let left = a.p_quantity;
    for (const s of w.stock.filter((x) => x.item_id === line.item_id && x.location_id === line.container_location_id)) {
      if (left <= 0) break;
      const part = Math.min(left, s.quantity);
      take(w, s.id, part);
      log(w, 'remove', s, part, s.location_id, null, `אבד: ${list.name}${a.p_note ? ` (${a.p_note})` : ''}`);
      left -= part;
    }
    line.missing += a.p_quantity;
    const id = w.nextId++;
    w.losses.push({ id, list_id: list.id, packing_item_id: line.id, item_id: line.item_id, quantity: a.p_quantity, note: a.p_note, lost_at: now(), found_at: null });
    return id;
  },
};
