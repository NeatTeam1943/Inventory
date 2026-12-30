import { useEffect, useRef, useState } from 'react';
import type { Area } from '../../../components/photo/areas';
import { useLocationImage } from '../../../lib/images';
import { areasOf } from '../../../lib/places';
import { useSession } from '../../../lib/session';
import type { Kind, Location, Rect } from '../../../lib/types';
import { saveDraft } from './saveDraft';

/** Permanent storage can only be inside permanent storage; anything can be inside it (issue 47). */
export const fitsIn = (kind: Kind | undefined, parent: Location | undefined) => !parent || kind !== 'storage' || parent.kind === 'storage';

/** A place while its form is open: what was typed, the new photo, its square on the parent's photo, and its areas. */
export function useLocationDraft(before: Partial<Location>) {
  const { locations, me, can } = useSession();
  const [place, setPlace] = useState<Partial<Location>>({ ...before, team_id: before.id ? before.team_id : (can('inventory.edit_all') ? null : me?.team ?? null) });
  const [photo, setPhoto] = useState<File | null>(null);
  const [rect, setRect] = useState<Rect | null>(before.image_rect ?? null);
  const savedAreas = before.id ? areasOf(locations, before.id) : [];
  const [areas, setAreas] = useState<Area[]>(() => savedAreas.map((c) => ({ key: 'loc-' + c.id, id: c.id, name: c.name, rect: c.image_rect })));
  const made = useRef(new Map<string, number>());

  const preview = usePreview(photo);
  const current = useLocationImage(place.id, place.has_image);
  const parent = locations.find((l) => l.id === place.parent_id);

  const set = <K extends keyof Location>(key: K, value: Location[K] | null) => setPlace((p) => ({ ...p, [key]: value }));
  const setParent = (id: number | null) => {
    set('parent_id', id);
    setRect(id === before.parent_id ? before.image_rect ?? null : null);
  };
  const setKind = (kind: Kind) => {
    set('kind', kind);
    if (!fitsIn(kind, parent)) setParent(null);
  };
  return {
    place, set, parent, setParent, setKind,
    rect, setRect,
    areas, setAreas, hadAreas: savedAreas.length > 0,
    setPhoto, image: preview ?? current,
    save: () => saveDraft({ place, before, photo, rect, areas, savedAreas, made: made.current }),
  };
}
export type LocationDraft = ReturnType<typeof useLocationDraft>;

/** An address that shows a photo that was not saved yet. */
function usePreview(photo: File | null): string | null {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return preview;
}
