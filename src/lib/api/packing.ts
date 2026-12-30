import type { Borrowed, Loan, Loss, PackingContainer, PackingItem, PackingList, PackingStatus } from '../types';
import { firstRow, from, rows, rpc } from './client';

/** Checklists, and what goes to and comes from other teams on the way.
 *  `force` = go on although something is missing, after the person saw the warning. */
export const packingApi = {
  packingLists: () => rows<PackingList>(from('packing_lists').order('event_date', { ascending: false, nullsFirst: true })),
  packingList: (id: number) => firstRow<PackingList>(from('packing_lists').eq('id', id)),
  packingItems: (list: number) => rows<PackingItem>(from('packing_items').eq('list_id', list).order('sort').order('id')),
  packingContainers: (list: number) => rows<PackingContainer>(from('packing_containers').eq('list_id', list).order('code')),

  savePackingList: (p: Partial<PackingList>) => rpc<number>('save_packing_list', {
    p_id: p.id ?? null, p_name: p.name, p_event_date: p.event_date || null, p_return_date: p.return_date || null, p_is_template: p.is_template ?? false,
  }),
  createReturnList: (location: number) => rpc<number>('create_return_list', { p_location: location }),
  copyPackingList: (source: number, name: string, event: string | null, ret: string | null) =>
    rpc<number>('copy_packing_list', { p_from: source, p_name: name, p_event_date: event, p_return_date: ret }),
  deletePackingList: (id: number) => rpc('delete_packing_list', { p_id: id }),
  setPackingStatus: (list: number, status: PackingStatus, force = false) =>
    rpc('set_packing_status', { p_list: list, p_status: status, p_force: force }),

  addContainer: (list: number, location: number | null, name: string | null) =>
    rpc<number>('add_packing_container', { p_list: list, p_location: location, p_code: null, p_name: name }),
  removeContainer: (list: number, location: number) => rpc('remove_packing_container', { p_list: list, p_location: location }),
  setContainerCheck: (list: number, location: number, checked: boolean, force = false) =>
    rpc('set_container_check', { p_list: list, p_location: location, p_checked: checked, p_force: force }),

  savePackingItem: (p: Partial<PackingItem> & { list_id: number }) => rpc<number>('save_packing_item', {
    p_id: p.id ?? null, p_list: p.list_id, p_item: p.item_id, p_quantity: p.quantity,
    p_source: p.source_location_id ?? null, p_container: p.container_location_id ?? null, p_cell: p.cell ?? null,
  }),
  deletePackingItem: (id: number) => rpc('delete_packing_item', { p_id: id }),
  setPackingCheck: (id: number, checked: boolean, force = false) =>
    rpc('set_packing_check', { p_id: id, p_checked: checked, p_force: force }),

  // ---- lent to other teams
  loans: (list: number) => rows<Loan>(from('loans').eq('list_id', list).order('lent_at', { ascending: false })),
  lend: (list: number, item: number, qty: number, borrower: string, note: string | null, force = false) =>
    rpc<number>('lend', { p_list: list, p_item: item, p_quantity: qty, p_borrower: borrower, p_note: note, p_force: force }),
  lendLine: (line: number, qty: number, borrower: string, note: string | null, force = false) =>
    rpc<number>('lend_line', { p_line: line, p_quantity: qty, p_borrower: borrower, p_note: note, p_force: force }),
  returnLoan: (id: number) => rpc('return_loan', { p_id: id }),

  // ---- lost on the way
  losses: (list: number) => rows<Loss>(from('losses').eq('list_id', list).order('lost_at', { ascending: false })),
  markLost: (line: number, qty: number, note: string | null, force = false) =>
    rpc<number>('mark_lost', { p_line: line, p_quantity: qty, p_note: note, p_force: force }),
  markFound: (id: number) => rpc('mark_found', { p_id: id }),

  // ---- taken from other teams
  borrowed: (list: number) => rows<Borrowed>(from('borrowed').eq('list_id', list).order('borrowed_at', { ascending: false })),
  borrow: (list: number, name: string, qty: number, lender: string, note: string | null) =>
    rpc<number>('borrow', { p_list: list, p_item_name: name, p_quantity: qty, p_lender: lender, p_note: note }),
  returnBorrowed: (id: number) => rpc('return_borrowed', { p_id: id }),
};
