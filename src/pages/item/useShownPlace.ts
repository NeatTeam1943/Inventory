import { useState } from 'react';
import { useLocationImage } from '../../lib/images';
import { photoOf } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { ItemHome, Stock } from '../../lib/types';

/** The place whose photo is on the part's page: the one that was picked, or else a home that has some of it. */
export function useShownPlace(homes: ItemHome[] | undefined, stock: Stock[] | undefined) {
  const { locations } = useSession();
  const [pickedId, setPickedId] = useState<number | null>(null);
  const homeInUse = homes?.find((h) => stock?.some((s) => s.location_id === h.location_id)) ?? homes?.[0];
  const id = pickedId ?? homeInUse?.location_id ?? null;
  const view = photoOf(locations, id);
  const image = useLocationImage(view?.place.id, view?.place.has_image);
  return {
    id,
    place: locations.find((l) => l.id === id),
    /** set when the part belongs there */
    home: homes?.find((h) => h.location_id === id),
    view, image, show: setPickedId,
  };
}
export type ShownPlace = ReturnType<typeof useShownPlace>;
