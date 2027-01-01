import { useRef, useState } from 'react';
import { api } from '../../lib/api';
import { useLocationImage } from '../../lib/images';
import { byName, pathTo, photoOf, withInner } from '../../lib/places';
import { sameRect } from '../../lib/rect';
import { useSession } from '../../lib/session';
import type { ItemHome, Location, Rect } from '../../lib/types';

/** The cabinet around a home: the place whose photo shows it, or else the main place it is in. */
const cabinetOf = (all: Location[], home: number) => photoOf(all, home)?.place ?? pathTo(all, home)[0];
const areasIn = (all: Location[], cabinet: Location) => {
  const inside = withInner(all, cabinet.id);
  return all.filter((l) => inside.has(l.id) && l.id !== cabinet.id && l.active && l.kind === 'storage').sort(byName);
};

/** Is there an area to pick in this home, or a photo to mark a new one on? */
export function canPickArea(all: Location[], home: number): boolean {
  const cabinet = cabinetOf(all, home);
  return !!cabinet && ((cabinet.has_image && cabinet.can_edit) || areasIn(all, cabinet).length > 0);
}

/** A home while it is edited: which area of the cabinet it is, or a square on the photo that becomes a new area (issue 152). */
export function useHomeArea(itemId: number, home: ItemHome, homes: ItemHome[]) {
  const { locations, reloadLookups } = useSession();
  const cabinet = cabinetOf(locations, home.location_id);
  const image = useLocationImage(cabinet.id, cabinet.has_image);
  const [placeId, setPlaceId] = useState(home.location_id);
  const savedSpot = home.location_id === cabinet.id ? home.image_rect : null;
  const [rect, setRect] = useState<Rect | null>(savedSpot);
  const [name, setName] = useState('');
  const [cell, setCell] = useState(home.cell ?? '');
  const madeId = useRef<number | null>(null);   // a second try after a lost connection must not make the area twice

  const taken = new Set(homes.map((h) => h.location_id));
  const mayPick = (id: number) => id === home.location_id || !taken.has(id);
  // Who may not change the cabinet marks only the part's own spot on it, as before.
  const isNewArea = cabinet.can_edit && rect !== null && !sameRect(rect, savedSpot);

  const makeArea = async () => {
    const id = await api.saveLocation({
      id: madeId.current ?? undefined, code: '', name: name.trim(), kind: cabinet.kind, parent_id: cabinet.id, team_id: cabinet.team_id, active: true,
    });
    madeId.current = id;
    await api.setLocationRect(id, rect);
    return id;
  };
  const save = async () => {
    const to = isNewArea ? await makeArea() : placeId;
    if (to === home.location_id) await api.setHome(itemId, to, to === cabinet.id ? rect : home.image_rect, cell || null, home.notes);
    else {
      await api.moveHome(itemId, home.location_id, to, cell || null);
      if (rect && !isNewArea) await api.setHome(itemId, to, rect, cell || null, home.notes);
    }
    reloadLookups();
  };
  return {
    cabinet, image, placeId, rect, isNewArea, name, setName, cell, setCell, save,
    areas: areasIn(locations, cabinet).filter((l) => mayPick(l.id)),
    /** the area on the photo that the picked place is, or is inside of */
    shownArea: pathTo(locations, placeId).find((l) => l.parent_id === cabinet.id)?.id,
    canDraw: cabinet.can_edit || mayPick(cabinet.id),
    canBeWhole: mayPick(cabinet.id),
    willMove: isNewArea || placeId !== home.location_id,
    isReady: !isNewArea || name.trim() !== '',
    pick: (id: number) => { setPlaceId(id); setRect(id === cabinet.id && id === home.location_id ? savedSpot : null); },
    draw: (r: Rect | null) => { setRect(r); if (r) setPlaceId(cabinet.id); },
  };
}
export type HomeArea = ReturnType<typeof useHomeArea>;
