import type { AreaLabel, Location, Rect } from '../types';
import { firstRow, from, rows, rpc } from './client';

export const locationsApi = {
  // the list leaves the photos out (see lib/images.ts); thumbnails are small
  locations: () => rows<Location>(from('location_list').order('code')),
  locationImage: async (id: number) =>
    (await firstRow<{ image: string | null }>(from('location_images', 'image').eq('id', id)))?.image ?? null,
  saveLocation: (l: Partial<Location>) => rpc<number>('save_location', {
    p_id: l.id ?? null, p_code: l.code, p_name: l.name, p_description: l.description ?? null, p_kind: l.kind,
    p_parent_id: l.parent_id ?? null, p_team_id: l.team_id ?? null, p_active: l.active ?? true,
    p_count_interval_days: l.count_interval_days ?? null,
  }),
  setLocationImage: (id: number, image: string | null, thumb: string | null) =>
    rpc('set_location_image', { p_id: id, p_image: image, p_thumb: thumb }),
  setLocationRect: (id: number, rect: Rect | null) => rpc('set_location_rect', { p_id: id, p_rect: rect }),
  setLocationProject: (id: number, on: boolean) => rpc('set_location_project', { p_id: id, p_on: on }),
  setLocationAreaLabel: (id: number, label: AreaLabel | null) => rpc('set_location_area_label', { p_id: id, p_label: label }),
  deleteLocation: (id: number) => rpc('delete_location', { p_id: id }),
  markCounted: (id: number) => rpc('mark_counted', { p_location: id }),
};
