import type { Movement, Stock } from '../types';
import { from, rows, rpc } from './client';
import { whereIn } from './filters';

/** One row of a full count: how many the system had, and how many were found. */
export interface CountedRow { stock: number; was: number; quantity: number }

export const stockApi = {
  stock: (filter: { item?: number; location?: number | number[]; home?: number | number[]; away?: boolean }) => {
    const query = whereIn(from('stock'), { item_id: filter.item, location_id: filter.location, home_location_id: filter.home });
    return rows<Stock>((filter.away ? query.eq('is_away', true) : query).order('location_code'));
  },
  addStock: (item: number, location: number, qty: number, state: number | null, home: number | null, note: string | null) =>
    rpc<number>('add_stock', { p_item: item, p_location: location, p_quantity: qty, p_state: state, p_home: home, p_note: note }),
  removeStock: (stock: number, qty: number, note: string | null) =>
    rpc('remove_stock', { p_stock: stock, p_quantity: qty, p_note: note }),
  setCount: (stock: number, qty: number) => rpc('set_count', { p_stock: stock, p_quantity: qty, p_note: null }),
  countItem: (item: number, counts: CountedRow[]) => rpc('count_item', { p_item: item, p_counts: counts }),
  changeState: (stock: number, qty: number, state: number, note: string | null) =>
    rpc<number>('change_state', { p_stock: stock, p_quantity: qty, p_state: state, p_note: note }),
  setStockHome: (stock: number, home: number | null) => rpc('set_stock_home', { p_stock: stock, p_home: home }),
  setStockNotes: (stock: number, notes: string) => rpc('set_stock_notes', { p_stock: stock, p_notes: notes }),

  // ---- moving
  moveStock: (stock: number, qty: number, to: number, note: string | null = null, expected: string | null = null, reason: string | null = null) =>
    rpc<number>('move_stock', {
      p_stock: stock, p_quantity: qty, p_to: to, p_note: note, p_expected_return: expected, p_reason: reason, p_packing_list: null,
    }),
  returnHome: (stock: number) => rpc('return_home', { p_stock: stock, p_note: null }),
  moveLocation: (location: number, to: number, expected: string | null, reason: string | null) =>
    rpc<number>('move_location', { p_from: location, p_to: to, p_expected_return: expected, p_reason: reason, p_note: null }),
  returnLocationHome: (location: number) => rpc<number>('return_location_home', { p_location: location, p_note: null }),

  /** What happened to a part, newest first. */
  movements: (item: number, limit = 100) =>
    rows<Movement>(from('movements').eq('item_id', item).order('at', { ascending: false }).limit(limit)),
};
