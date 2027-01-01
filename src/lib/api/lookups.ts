import type { AreaLabel, ItemTemplate, ItemType, State } from '../types';
import { firstRow, from, rows, rpc } from './client';

/** The lists that mentors edit in the admin page. */
export const lookupsApi = {
  states: () => rows<State>(from('states').order('sort')),
  saveState: (s: Partial<State>) => rpc<number>('save_state', {
    p_id: s.id ?? null, p_name: s.name, p_usable: s.counts_as_usable ?? true, p_is_default: s.is_default ?? false,
    p_color: s.color ?? '#4caf50', p_active: s.active ?? true, p_sort: s.sort ?? 0,
  }),

  itemTypes: () => rows<ItemType>(from('item_types').order('sort')),
  saveItemType: (t: Partial<ItemType>) => rpc<number>('save_item_type', {
    p_id: t.id ?? null, p_name: t.name, p_mode: t.quantity_mode ?? 'free_edit', p_active: t.active ?? true, p_sort: t.sort ?? 0,
  }),

  itemTemplates: () => rows<ItemTemplate>(from('part_templates').order('sort')),
  saveItemTemplate: (t: Omit<ItemTemplate, 'id' | 'sort'> & { id: number | null }) => rpc<number>('save_part_template', {
    p_id: t.id, p_name: t.name, p_item_type_id: t.item_type_id, p_fields: t.fields, p_active: t.active,
  }),
  deleteItemTemplate: (id: number) => rpc('delete_part_template', { p_id: id }),
  sortItemTemplates: (ids: number[]) => rpc('sort_part_templates', { p_ids: ids }),

  // what areas show on photos: the general choice, for all permanent storage
  areaLabel: async (): Promise<AreaLabel> =>
    (await firstRow<{ value: AreaLabel }>(from('settings', 'value').eq('key', 'area_label')))?.value ?? 'name',
  setDefaultAreaLabel: (label: AreaLabel) => rpc('set_default_area_label', { p_label: label }),
};
