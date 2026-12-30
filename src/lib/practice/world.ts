import type {
  Borrowed, Item, ItemHome, ItemType, Loan, Location, Loss, Movement, PackingContainer, PackingItem, PackingList, Permission, Person, State, Team,
} from '../types';
import { cabinetPhoto } from './photo';

// The made-up workshop of the guide. The rows are as the tables of the database keep them;
// what the database works out (totals, names) is added in views.ts.

export type PlaceRow = Omit<Location, 'total_quantity' | 'next_count_due' | 'can_edit' | 'has_image'>;
export type ItemRow = Omit<Item, 'can_edit' | 'next_count_due'>;
export type HomeRow = Omit<ItemHome, 'location_code' | 'location_name'>;
export interface StockRow {
  id: number; item_id: number; state_id: number; home_location_id: number | null; location_id: number; quantity: number;
  away_since: string | null; expected_return_at: string | null; away_reason: string | null; packing_list_id: number | null; notes: string | null; updated_at: string;
}
export type ListRow = Omit<PackingList, 'item_count' | 'checked_count'>;
export type LineRow = Pick<PackingItem, 'id' | 'list_id' | 'item_id' | 'quantity' | 'source_location_id' | 'container_location_id' | 'cell' | 'checked' | 'checked_at' | 'missing'>;
export type BoxRow = Omit<PackingContainer, 'code' | 'name'>;
export type LoanRow = Omit<Loan, 'item_name'> & { location_id: number };
export type LossRow = Omit<Loss, 'item_name'>;
export type MoveRow = Pick<Movement, 'id' | 'at' | 'item_id' | 'action' | 'quantity' | 'from_location_id' | 'to_location_id' | 'note'> & { from_state_id: number | null; to_state_id: number | null };

export interface World {
  nextId: number;
  permissions: string[];   // of the person who looks at the guide
  teams: Team[]; states: State[]; types: ItemType[]; roles: Permission[]; people: Person[];
  places: PlaceRow[]; photos: Record<number, string>;
  items: ItemRow[]; homes: HomeRow[]; stock: StockRow[]; log: MoveRow[];
  lists: ListRow[]; lines: LineRow[]; boxes: BoxRow[]; loans: LoanRow[]; borrowed: Borrowed[]; losses: LossRow[];
}

/** The places and parts that the guide's steps talk about. */
export const PLACE = { electric: 1, top: 2, bottom: 3, mechanic: 4, tools: 5, robot: 6, table: 7, boxElectric: 8, boxTools: 9 };
export const ITEM = { connector: 1, spark: 2, battery: 3, multimeter: 4, drill: 5, neo: 6, ties: 7 };
export const TEMPLATE = 50;
/** The first new row a chapter makes gets this number, and the next ones follow. */
export const FIRST_NEW = 1000;
export const ME = 'practice-me';

const DAY = 86_400_000;
export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString();
export const dateIn = (days: number) => new Date(Date.now() + days * DAY).toLocaleDateString('sv');

export function makeWorld(permissions: string[]): World {
  const now = daysFromNow(-30);
  const place = (id: number, name: string, kind: Location['kind'], more: Partial<PlaceRow> = {}): PlaceRow => ({
    id, code: `P${id}`, name, description: null, kind, parent_id: null, team_id: null, thumb: null, active: true,
    count_interval_days: null, last_counted_at: null, created_at: now, image_rect: null, is_project: false, area_label: null, ...more,
  });
  const item = (id: number, name: string, item_type_id: number, teams: string[], sku: string | null = null): ItemRow => ({
    id, name, description: null, item_type_id, unit_weight_g: null, sku, unit_price: null, purchase_url: null, cad_url: null, notes: null,
    active: true, teams, updated_at: now, count_interval_days: null, last_counted_at: null,
  });
  const person = (id: string, full_name: string, more: Partial<Person>): Person => ({
    id, full_name, team: null, position: 'member', is_admin: false, status: 'active', invited: false, requested_team: null,
    email: `${id}@example.com`, decided_at: now, created_at: now, ...more,
  });
  const right = (key: string, label: string, grp: string, sort: number, roles: string[]): Permission => ({ key, label, grp, sort, roles });

  const world: World = {
    nextId: 100, permissions,
    teams: [['build', 'בנייה'], ['software', 'תוכנה'], ['design', 'שרטוט']].map(([id, name], i) => ({ id, name, kind: 'team', sort: i, active: true })),
    states: [['תקין', '#2e7d32'], ['לבדיקה', '#f9a825'], ['תקול', '#c62828']].map(([name, color], i) => (
      { id: i + 1, name, counts_as_usable: i === 0, is_default: i === 0, color, active: true, sort: i + 1 })),
    types: [
      { id: 1, name: 'חלק מתכלה', quantity_mode: 'free_edit', active: true, sort: 1 },
      { id: 2, name: 'חלק קבוע', quantity_mode: 'move_only', active: true, sort: 2 },
      { id: 3, name: 'כלי עבודה', quantity_mode: 'move_only', active: true, sort: 3 },
    ],
    roles: [
      right('inventory.move', 'הזזת חלקים, החזרה למקום וסימון באריזה', 'מלאי', 1, ['member', 'team_lead', 'captain', 'mentor', 'admin']),
      right('inventory.adjust', 'הוספה והורדה של כמות, שינוי מצב, ספירה', 'מלאי', 2, ['member', 'team_lead', 'captain', 'mentor', 'admin']),
      right('inventory.edit_all', 'עריכת כל החלקים והמקומות', 'מלאי', 4, ['mentor', 'admin']),
      right('inventory.pack', 'רשימות אריזה לתחרות והשאלות', 'מלאי', 5, ['team_lead', 'captain', 'mentor', 'admin']),
      right('users.approve', 'אישור בקשות הצטרפות', 'משתמשים', 101, ['mentor', 'admin']),
    ],
    people: [
      person(ME, 'נועה לדוגמה', { team: 'build', position: 'mentor' }),
      person('tal', 'טל לדוגמה', { team: 'software', position: 'team_lead' }),
      person('ido', 'עידו לדוגמה', { status: 'pending', requested_team: 'build', position: null, decided_at: null }),
    ],
    places: [
      place(PLACE.electric, 'ארון חשמל', 'storage'),
      place(PLACE.top, 'מדף עליון', 'storage', { parent_id: PLACE.electric, image_rect: { x: 0.08, y: 0.1, w: 0.84, h: 0.36 } }),
      place(PLACE.bottom, 'מדף תחתון', 'storage', { parent_id: PLACE.electric, image_rect: { x: 0.08, y: 0.52, w: 0.84, h: 0.36 } }),
      place(PLACE.mechanic, 'ארון מכניקה', 'storage'),
      place(PLACE.tools, 'ארון כלים', 'storage'),
      place(PLACE.robot, 'רובוט 2026', 'temporary', { is_project: true }),
      place(PLACE.table, 'שולחן עבודה', 'temporary'),
      place(PLACE.boxElectric, 'טוט חשמל', 'competition'),
      place(PLACE.boxTools, 'טוט כלים', 'competition'),
    ],
    photos: { [PLACE.electric]: cabinetPhoto('ארון חשמל', 2, 1), [PLACE.mechanic]: cabinetPhoto('ארון מכניקה', 3, 2), [PLACE.tools]: cabinetPhoto('ארון כלים', 3, 1) },
    items: [
      item(ITEM.connector, 'מחבר אנדרסון', 1, []),
      item(ITEM.spark, 'בקר SPARK MAX', 2, ['software'], 'REV-11-2158'),
      item(ITEM.battery, 'סוללה 12V', 2, []),
      item(ITEM.multimeter, 'מולטימטר', 3, ['software']),
      item(ITEM.drill, 'מברגה', 3, []),
      item(ITEM.neo, 'מנוע NEO', 2, ['build'], 'REV-21-1650'),
      item(ITEM.ties, 'אזיקונים', 1, []),
    ],
    homes: [], stock: [], log: [], lists: [], lines: [], boxes: [], loans: [], borrowed: [], losses: [],
  };

  const put = (item_id: number, home: number, quantity: number, at = home, more: Partial<StockRow> = {}) => world.stock.push({
    id: world.nextId++, item_id, state_id: 1, home_location_id: home, location_id: at, quantity,
    away_since: at === home ? null : daysFromNow(-6), expected_return_at: null, away_reason: null, packing_list_id: null, notes: null, updated_at: now, ...more,
  });
  const home = (item_id: number, location_id: number, quantity: number) => {
    world.homes.push({ item_id, location_id, image_rect: null, cell: null, notes: null });
    world.log.push({ id: world.nextId++, at: now, item_id, action: 'add', quantity, from_location_id: null, to_location_id: location_id, note: null, from_state_id: null, to_state_id: 1 });
    put(item_id, location_id, quantity);
  };
  home(ITEM.connector, PLACE.top, 24);
  home(ITEM.spark, PLACE.top, 6);
  home(ITEM.battery, PLACE.bottom, 6);
  home(ITEM.multimeter, PLACE.tools, 2);
  home(ITEM.drill, PLACE.tools, 2);
  home(ITEM.neo, PLACE.mechanic, 8);
  home(ITEM.ties, PLACE.bottom, 500);
  put(ITEM.battery, PLACE.bottom, 1, PLACE.robot);
  put(ITEM.neo, PLACE.mechanic, 4, PLACE.robot);
  put(ITEM.multimeter, PLACE.tools, 1, PLACE.table, { expected_return_at: dateIn(-2), away_reason: 'בדיקת חיווט' });

  world.lists.push({ id: TEMPLATE, name: 'ציוד קבוע לתחרות', event_date: null, return_date: null, is_template: true, kind: 'event', status: 'packing_out', status_changed_at: null });
  for (const box of [PLACE.boxElectric, PLACE.boxTools]) world.boxes.push({ list_id: TEMPLATE, location_id: box, checked: false, stayed: false });
  const line = (item_id: number, quantity: number, source_location_id: number, container_location_id: number) => world.lines.push({
    id: world.nextId++, list_id: TEMPLATE, item_id, quantity, source_location_id, container_location_id, cell: null, checked: false, checked_at: null, missing: 0,
  });
  line(ITEM.battery, 4, PLACE.bottom, PLACE.boxElectric);
  line(ITEM.spark, 2, PLACE.top, PLACE.boxElectric);
  line(ITEM.connector, 10, PLACE.top, PLACE.boxElectric);
  line(ITEM.multimeter, 1, PLACE.tools, PLACE.boxTools);
  line(ITEM.drill, 1, PLACE.tools, PLACE.boxTools);
  world.nextId = FIRST_NEW;
  return world;
}
