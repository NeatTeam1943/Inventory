import type { Item, ItemHome, ItemSummary, Rect } from '../types';
import { firstRow, from, rows, rpc } from './client';
import { whereIn } from './filters';

/** A part from a file, with its home and how many there are. */
export type NewItem = Pick<Item, 'name' | 'item_type_id' | 'teams'>
  & Partial<Pick<Item, 'description' | 'unit_weight_g' | 'sku' | 'unit_price' | 'purchase_url' | 'cad_url' | 'notes' | 'count_interval_days'>>
  & { home: number | null; quantity: number | null };

export const itemsApi = {
  summary: () => rows<ItemSummary>(from('item_summary').order('name')),
  items: () => rows<Item>(from('items').order('name')),
  item: (id: number) => firstRow<Item>(from('items').eq('id', id)),
  saveItem: (i: Partial<Item>) => rpc<number>('save_item', {
    p_id: i.id ?? null, p_name: i.name, p_description: i.description ?? null, p_item_type_id: i.item_type_id,
    p_unit_weight_g: i.unit_weight_g ?? null, p_sku: i.sku ?? null, p_unit_price: i.unit_price ?? null,
    p_purchase_url: i.purchase_url ?? null, p_cad_url: i.cad_url ?? null, p_notes: i.notes ?? null,
    p_teams: i.teams ?? [], p_active: i.active ?? true,
  }),
  /** All of them, or none. Returns how many were made. */
  importItems: (parts: NewItem[]) => rpc<number>('import_items', { p_rows: parts }),
  setItemCountInterval: (id: number, days: number | null) => rpc('set_item_count_interval', { p_id: id, p_days: days }),
  deleteItem: (id: number) => rpc('delete_item', { p_id: id }),

  itemPhoto: async (id: number) =>
    (await firstRow<{ image: string }>(from('item_photos', 'image').eq('item_id', id)))?.image ?? null,
  setItemPhoto: (id: number, image: string | null) => rpc('set_item_photo', { p_item: id, p_image: image }),

  // ---- where a part belongs
  homes: (filter: { item?: number; location?: number | number[] }) =>
    rows<ItemHome>(whereIn(from('item_homes'), { item_id: filter.item, location_id: filter.location })),
  setHome: (item: number, location: number, rect: Rect | null, cell: string | null, notes: string | null) =>
    rpc('set_item_home', { p_item: item, p_location: location, p_image_rect: rect, p_cell: cell, p_notes: notes }),
  /** The home changes to another place, with what is kept there. */
  moveHome: (item: number, from: number, to: number, cell: string | null) =>
    rpc('move_item_home', { p_item: item, p_from: from, p_to: to, p_cell: cell }),
  removeHome: (item: number, location: number) => rpc('remove_item_home', { p_item: item, p_location: location }),
};
