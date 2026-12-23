import { clearCache } from './cache';
import { checkVersion } from './version';
import { inv, supabase } from './supabase';
import type {
  Bom, BomLine, Borrowed,
  Item, ItemHome, ItemSummary, ItemType, Loan, Location, Me, Movement, PackingContainer, PackingItem,
  PackingList, PackingStatus, Permission, Person, Position, Rect, State, Stock, Team,
} from './types';

// Errors from the database come back in Hebrew already (raise exception '...').
export class ApiError extends Error {}

async function rows<T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await q;
  if (error) throw new ApiError(error.message);
  return (data ?? []) as T[];
}
async function rpc<T = unknown>(schema: 'inventory_api', fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // JSON drops undefined values, and the server finds a function by the names of
  // the arguments it gets: one missing name and it answers "Could not find the function".
  const all = Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v ?? null]));
  const { data, error } = await supabase.schema(schema).rpc(fn, all);
  clearCache();   // every rpc is a change; also after an error, which may have come after saving
  if (error?.code === 'PGRST202') {   // no such function: usually this tab runs an old version of the site
    checkVersion();
    throw new ApiError('השמירה נכשלה. ייתכן שהאתר פתוח בגרסה ישנה: כדאי לרענן את הדף ולנסות שוב.');
  }
  if (error) throw new ApiError(error.message);
  return data as T;
}
const r = <T = unknown>(fn: string, args: Record<string, unknown> = {}) => rpc<T>('inventory_api', fn, args);

export const api = {
  // ---- who am I
  me: async (): Promise<Me | null> => (await rows<Me>(inv().from('me').select('*')))[0] ?? null,

  claimMyProfile: () => r<boolean>('claim_my_profile'),
  requestJoin: (name: string, team: string | null, note: string | null) =>
    r<string>('request_join', { p_full_name: name, p_team: team, p_note: note }),

  // ---- people (users.approve / users.edit_membership / users.grant_permissions)
  people: () => rows<Person>(inv().from('people').select('*').order('full_name')),
  decideUser: (id: string, approve: boolean, team: string | null, position: Position, link: string | null) =>
    r('decide_user', { p_user: id, p_approve: approve, p_team: team, p_position: position, p_link: link }),
  saveUser: (p: Person) => r('save_user', {
    p_user: p.id, p_full_name: p.full_name, p_team: p.team, p_position: p.position, p_is_admin: p.is_admin, p_status: p.status,
  }),
  inviteUser: (name: string, email: string, team: string | null, position: Position) =>
    r<string>('invite_user', { p_full_name: name, p_email: email, p_team: team, p_position: position }),
  permissions: () => rows<Permission>(inv().from('permissions').select('*').order('sort')),
  setRolePermission: (role: string, perm: string, on: boolean) => r('set_role_permission', { p_role: role, p_perm: perm, p_on: on }),
  saveTeam: (t: Partial<Team>) => r('save_team', { p_id: t.id, p_name: t.name, p_kind: t.kind ?? 'team', p_sort: t.sort ?? 0, p_active: t.active ?? true }),

  // ---- lookups
  teams: () => rows<Team>(inv().from('teams').select('*').order('sort')),
  states: () => rows<State>(inv().from('states').select('*').order('sort')),
  itemTypes: () => rows<ItemType>(inv().from('item_types').select('*').order('sort')),
  saveState: (s: Partial<State>) => r<number>('save_state', {
    p_id: s.id ?? null, p_name: s.name, p_usable: s.counts_as_usable ?? true, p_is_default: s.is_default ?? false,
    p_color: s.color ?? '#4caf50', p_active: s.active ?? true, p_sort: s.sort ?? 0,
  }),
  saveItemType: (t: Partial<ItemType>) => r<number>('save_item_type', {
    p_id: t.id ?? null, p_name: t.name, p_mode: t.quantity_mode ?? 'free_edit', p_active: t.active ?? true, p_sort: t.sort ?? 0,
  }),

  // ---- locations
  // the list leaves the photos out (see lib/images.ts); thumbnails are small
  locations: () => rows<Location>(inv().from('location_list').select('*').order('code')),
  locationImage: async (id: number) =>
    (await rows<{ image: string | null }>(inv().from('location_images').select('image').eq('id', id)))[0]?.image ?? null,
  saveLocation: (l: Partial<Location>) => r<number>('save_location', {
    p_id: l.id ?? null, p_code: l.code, p_name: l.name, p_description: l.description ?? null, p_kind: l.kind,
    p_parent_id: l.parent_id ?? null, p_team_id: l.team_id ?? null, p_active: l.active ?? true,
    p_count_interval_days: l.count_interval_days ?? null,
  }),
  setLocationImage: (id: number, image: string | null, thumb: string | null) => r('set_location_image', { p_id: id, p_image: image, p_thumb: thumb }),
  setLocationRect: (id: number, rect: Rect | null) => r('set_location_rect', { p_id: id, p_rect: rect }),
  setLocationProject: (id: number, on: boolean) => r('set_location_project', { p_id: id, p_on: on }),
  deleteLocation: (id: number) => r('delete_location', { p_id: id }),
  markCounted: (id: number) => r('mark_counted', { p_location: id }),

  // ---- items
  summary: () => rows<ItemSummary>(inv().from('item_summary').select('*').order('name')),
  item: async (id: number) => (await rows<Item>(inv().from('items').select('*').eq('id', id)))[0] ?? null,
  items: () => rows<Item>(inv().from('items').select('*').order('name')),
  saveItem: (i: Partial<Item>) => r<number>('save_item', {
    p_id: i.id ?? null, p_name: i.name, p_description: i.description ?? null, p_item_type_id: i.item_type_id,
    p_unit_weight_g: i.unit_weight_g ?? null, p_sku: i.sku ?? null, p_unit_price: i.unit_price ?? null,
    p_purchase_url: i.purchase_url ?? null, p_cad_url: i.cad_url ?? null, p_notes: i.notes ?? null,
    p_teams: i.teams ?? [], p_active: i.active ?? true,
  }),
  setItemCountInterval: (id: number, days: number | null) => r('set_item_count_interval', { p_id: id, p_days: days }),
  deleteItem: (id: number) => r('delete_item', { p_id: id }),
  itemPhoto: async (id: number) =>
    (await rows<{ image: string }>(inv().from('item_photos').select('image').eq('item_id', id)))[0]?.image ?? null,
  setItemPhoto: (id: number, image: string | null) => r('set_item_photo', { p_item: id, p_image: image }),
  homes: (filter: { item?: number; location?: number | number[] }) => {
    let q = inv().from('item_homes').select('*');
    if (filter.item) q = q.eq('item_id', filter.item);
    if (Array.isArray(filter.location)) q = q.in('location_id', filter.location);
    else if (filter.location) q = q.eq('location_id', filter.location);
    return rows<ItemHome>(q);
  },
  setHome: (item: number, location: number, rect: Rect | null, cell: string | null, notes: string | null) =>
    r('set_item_home', { p_item: item, p_location: location, p_image_rect: rect, p_cell: cell, p_notes: notes }),
  removeHome: (item: number, location: number) => r('remove_item_home', { p_item: item, p_location: location }),

  // ---- stock
  stock: (filter: { item?: number; location?: number | number[]; home?: number | number[]; away?: boolean }) => {
    let q = inv().from('stock').select('*');
    if (filter.item) q = q.eq('item_id', filter.item);
    if (Array.isArray(filter.location)) q = q.in('location_id', filter.location);
    else if (filter.location) q = q.eq('location_id', filter.location);
    if (Array.isArray(filter.home)) q = q.in('home_location_id', filter.home);
    else if (filter.home) q = q.eq('home_location_id', filter.home);
    if (filter.away) q = q.eq('is_away', true);
    return rows<Stock>(q.order('location_code'));
  },
  addStock: (item: number, location: number, qty: number, state: number | null, home: number | null, note: string | null) =>
    r<number>('add_stock', { p_item: item, p_location: location, p_quantity: qty, p_state: state, p_home: home, p_note: note }),
  removeStock: (stock: number, qty: number, note: string | null) => r('remove_stock', { p_stock: stock, p_quantity: qty, p_note: note }),
  setCount: (stock: number, qty: number) => r('set_count', { p_stock: stock, p_quantity: qty, p_note: null }),
  countItem: (item: number, counts: { stock: number; was: number; quantity: number }[]) => r('count_item', { p_item: item, p_counts: counts }),
  moveStock: (stock: number, qty: number, to: number, note: string | null, expected: string | null, reason: string | null) =>
    r<number>('move_stock', { p_stock: stock, p_quantity: qty, p_to: to, p_note: note, p_expected_return: expected, p_reason: reason, p_packing_list: null }),
  returnHome: (stock: number) => r('return_home', { p_stock: stock, p_note: null }),
  moveLocation: (from: number, to: number, expected: string | null, reason: string | null) =>
    r<number>('move_location', { p_from: from, p_to: to, p_expected_return: expected, p_reason: reason, p_note: null }),
  returnLocationHome: (location: number) => r<number>('return_location_home', { p_location: location, p_note: null }),
  changeState: (stock: number, qty: number, state: number, note: string | null) =>
    r<number>('change_state', { p_stock: stock, p_quantity: qty, p_state: state, p_note: note }),
  setStockHome: (stock: number, home: number | null) => r('set_stock_home', { p_stock: stock, p_home: home }),
  setStockNotes: (stock: number, notes: string) => r('set_stock_notes', { p_stock: stock, p_notes: notes }),
  movements: (filter: { item?: number; location?: number }, limit = 100) => {
    let q = inv().from('movements').select('*');
    if (filter.item) q = q.eq('item_id', filter.item);
    if (filter.location) q = q.or(`from_location_id.eq.${filter.location},to_location_id.eq.${filter.location}`);
    return rows<Movement>(q.order('at', { ascending: false }).limit(limit));
  },

  // ---- competitions
  packingLists: () => rows<PackingList>(inv().from('packing_lists').select('*').order('event_date', { ascending: false, nullsFirst: true })),
  packingList: async (id: number) => (await rows<PackingList>(inv().from('packing_lists').select('*').eq('id', id)))[0] ?? null,
  packingItems: (list: number) => rows<PackingItem>(inv().from('packing_items').select('*').eq('list_id', list).order('sort').order('id')),
  packingContainers: (list: number) => rows<PackingContainer>(inv().from('packing_containers').select('*').eq('list_id', list).order('code')),
  savePackingList: (p: Partial<PackingList>) => r<number>('save_packing_list', {
    p_id: p.id ?? null, p_name: p.name, p_event_date: p.event_date || null, p_return_date: p.return_date || null, p_is_template: p.is_template ?? false,
  }),
  createReturnList: (location: number) => r<number>('create_return_list', { p_location: location }),
  copyPackingList: (from: number, name: string, event: string | null, ret: string | null) =>
    r<number>('copy_packing_list', { p_from: from, p_name: name, p_event_date: event, p_return_date: ret }),
  deletePackingList: (id: number) => r('delete_packing_list', { p_id: id }),
  addContainer: (list: number, location: number | null, name: string | null) =>
    r<number>('add_packing_container', { p_list: list, p_location: location, p_code: null, p_name: name }),
  savePackingItem: (p: Partial<PackingItem> & { list_id: number }) => r<number>('save_packing_item', {
    p_id: p.id ?? null, p_list: p.list_id, p_item: p.item_id, p_quantity: p.quantity,
    p_source: p.source_location_id ?? null, p_container: p.container_location_id ?? null, p_cell: p.cell ?? null,
  }),
  deletePackingItem: (id: number) => r('delete_packing_item', { p_id: id }),
  setPackingCheck: (id: number, checked: boolean) => r('set_packing_check', { p_id: id, p_checked: checked }),
  setContainerCheck: (list: number, location: number, checked: boolean) =>
    r('set_container_check', { p_list: list, p_location: location, p_checked: checked }),
  setPackingStatus: (list: number, status: PackingStatus) => r('set_packing_status', { p_list: list, p_status: status }),
  loans: (list?: number) => {
    let q = inv().from('loans').select('*');
    if (list) q = q.eq('list_id', list);
    return rows<Loan>(q.order('lent_at', { ascending: false }));
  },
  lend: (list: number | null, item: number, qty: number, borrower: string, note: string | null) =>
    r<number>('lend', { p_list: list, p_item: item, p_quantity: qty, p_borrower: borrower, p_note: note }),
  lendLine: (line: number, qty: number, borrower: string, note: string | null) =>
    r<number>('lend_line', { p_line: line, p_quantity: qty, p_borrower: borrower, p_note: note }),
  returnLoan: (id: number) => r('return_loan', { p_id: id }),
  borrowed: (list: number) => rows<Borrowed>(inv().from('borrowed').select('*').eq('list_id', list).order('borrowed_at', { ascending: false })),
  borrow: (list: number, name: string, qty: number, lender: string, note: string | null) =>
    r<number>('borrow', { p_list: list, p_item_name: name, p_quantity: qty, p_lender: lender, p_note: note }),
  returnBorrowed: (id: number) => r('return_borrowed', { p_id: id }),

  // ---- feedback (becomes a GitHub issue; see .github/workflows/feedback.yml)
  sendFeedback: (title: string, body: string | null, page: string, screenshot: string | null) =>
    r<number>('send_feedback', { p_title: title, p_body: body, p_page: page, p_screenshot: screenshot, p_user_agent: navigator.userAgent }),
  myFeedback: () => rows<{ id: number; created_at: string; title: string; status: 'pending' | 'sent' | 'failed'; issue_number: number | null; issue_url: string | null }>(
    inv().from('my_feedback').select('*').order('created_at', { ascending: false }).limit(20)),

  // ---- BOM
  boms: () => rows<Bom>(inv().from('boms').select('*').order('name')),
  bom: async (id: number) => (await rows<Bom>(inv().from('boms').select('*').eq('id', id)))[0] ?? null,
  bomLines: (bom: number) => rows<BomLine>(inv().from('bom_lines').select('*').eq('bom_id', bom).order('sort').order('id')),
  saveBom: (b: Partial<Bom>) => r<number>('save_bom', {
    p_id: b.id ?? null, p_name: b.name, p_description: b.description ?? null, p_team: b.team_id ?? null,
    p_location: b.location_id ?? null, p_active: b.active ?? true,
  }),
  copyBom: (from: number, name: string) => r<number>('copy_bom', { p_from: from, p_name: name }),
  deleteBom: (id: number) => r('delete_bom', { p_id: id }),
  setBomLine: (bom: number, item: number, qty: number, notes: string | null) =>
    r('set_bom_line', { p_bom: bom, p_item: item, p_quantity: qty, p_notes: notes }),

};
