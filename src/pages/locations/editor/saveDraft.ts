import type { Area } from '../../../components/photo/areas';
import { api } from '../../../lib/api';
import { saveLocationPhoto } from '../../../lib/images';
import { sameRect } from '../../../lib/rect';
import type { Location, Rect } from '../../../lib/types';

interface Draft {
  place: Partial<Location>;
  before: Partial<Location>;
  photo: File | null;
  rect: Rect | null;
  areas: Area[];
  savedAreas: Location[];
  /** What an earlier try already created: a second try after a lost connection must not create it twice. */
  made: Map<string, number>;
}

const SELF = 'self';

/** Saves a place with everything on its form. Only what changed is sent. */
export async function saveDraft(draft: Draft) {
  const { place, before, photo, areas, made } = draft;
  if (areas.some((a) => !a.name.trim())) throw new Error('לכל אזור צריך שם');
  const id = await api.saveLocation({ ...place, id: place.id ?? made.get(SELF) });
  made.set(SELF, id);
  if (photo) await saveLocationPhoto(id, photo);
  for (const area of areas) await saveArea(draft, id, area);

  const isProject = place.kind === 'temporary' && !!place.is_project;
  if (isProject !== !!before.is_project) await api.setLocationProject(id, isProject);
  const label = place.area_label ?? null;
  if (label !== (before.area_label ?? null)) await api.setLocationAreaLabel(id, label);
  await saveRect(draft, id);
}

/** An area that was marked on the photo is a place inside this one. */
async function saveArea({ place, savedAreas, made }: Draft, parentId: number, area: Area) {
  const was = savedAreas.find((l) => l.id === area.id);
  const name = area.name.trim();
  let id = area.id;
  if (!was || was.name !== name) {
    id = await api.saveLocation(was
      ? { ...was, name, kind: was.kind === 'storage' ? place.kind : was.kind }
      : { id: made.get(area.key), code: '', name, kind: place.kind, team_id: place.team_id ?? null, parent_id: parentId, active: true });
    made.set(area.key, id);
  }
  if (!sameRect(area.rect, was?.image_rect)) await api.setLocationRect(id!, area.rect);
}

/** The square of this place on its parent's photo. In another parent the old square means nothing. */
async function saveRect({ place, before, rect }: Draft, id: number) {
  const was = place.parent_id === before.parent_id ? before.image_rect : null;
  if (!sameRect(rect, was) && (rect === null || place.parent_id)) await api.setLocationRect(id, rect);
}
