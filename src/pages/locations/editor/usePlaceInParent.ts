import { useAreaMark } from '../../../lib/areaLabels';
import { useLocationImage } from '../../../lib/images';
import { areasOf, photoOf, withInner } from '../../../lib/places';
import { useSession } from '../../../lib/session';
import type { Location } from '../../../lib/types';
import { fitsIn, type LocationDraft } from './useLocationDraft';

/** The photo around a place. A drawer usually has none of its own: it is shown on the photo of its cabinet. */
export function usePlaceInParent({ place, parent }: LocationDraft) {
  const { locations } = useSession();
  const own = place.id ? withInner(locations, place.id) : new Set<number>();   // a place can't be inside itself or its own areas
  const mayHold = (l: Location) => !own.has(l.id) && fitsIn(place.kind, l);
  const shown = photoOf(locations, parent?.id ?? null);
  const image = useLocationImage(shown?.place.id, shown?.place.has_image);
  // the drawers marked on that photo: tapping one puts this place in it, no marking needed (issue 83)
  const drawers = shown ? areasOf(locations, shown.place.id).filter((l) => l.image_rect && mayHold(l)) : [];
  const markOf = useAreaMark(drawers);
  return {
    /** the places this one can be moved into; the one it is in now stays in the list anyway */
    options: locations.filter((l) => !own.has(l.id) && (l.id === place.parent_id || (l.active && mayHold(l)))),
    shown,
    image,
    drawers: drawers.map((l) => ({ id: l.id, rect: l.image_rect!, ...markOf(l) })),
  };
}
export type PlaceInParent = ReturnType<typeof usePlaceInParent>;
