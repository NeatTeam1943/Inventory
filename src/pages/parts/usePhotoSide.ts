import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { useLocationImage } from '../../lib/images';
import { pathTo, photoOf, whereToLook, withInner } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { ItemHome, ItemSummary, Stock } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import type { PartsFilter } from './usePartsFilter';

interface PartPlaces { item: number; stock: Stock[]; homes: ItemHome[] }

async function loadPartPlaces(item: number): Promise<PartPlaces> {
  const [stock, homes] = await Promise.all([api.stock({ item }), api.homes({ item })]);
  return { item, stock, homes };
}

/** The photo beside the list (on a computer): which part is picked, and which place is shown. */
export function usePhotoSide({ place: listPlace, setPlace: setListPlace, inPlace }: PartsFilter) {
  const { locations } = useSession();
  const [selected, setSelected] = useState<ItemSummary | null>(null);
  const [placeId, setPlaceId] = useState<number | null>(null);
  const openedFor = useRef<number | null>(null);   // the part whose place was opened

  // an area without a photo of its own is shown on the photo of its cabinet
  const view = photoOf(locations, placeId);
  const viewId = view?.place.id;
  const image = useLocationImage(viewId, view?.place.has_image);
  const homes = useLoad<ItemHome[]>(() => (viewId ? api.homes({ location: viewId }) : Promise.resolve([])), [viewId]);
  const loaded = useLoad(() => (selected ? loadPartPlaces(selected.id) : Promise.resolve(null)), [selected?.id]);
  const partPlaces = loaded.data && loaded.data.item === selected?.id ? loaded.data : null;   // not the part picked before

  // A picked part opens the photo of a place that has it; only a part with no stock opens its home (issue 67).
  const openPlaceOf = ({ stock, homes: itsHomes }: PartPlaces) => {
    const rank = (s: Stock) => (!inPlace || inPlace.has(s.location_id) ? 0 : 4) + (s.location_kind === 'storage' ? 0 : 2) + (s.counts_as_usable ? 0 : 1);
    const first = [...stock].sort((x, y) => rank(x) - rank(y))[0];
    setPlaceId(first?.location_id ?? itsHomes[0]?.location_id ?? null);
  };
  useEffect(() => {
    if (!partPlaces || openedFor.current === partPlaces.item) return;   // a background refresh keeps the photo that is open
    openedFor.current = partPlaces.item;
    openPlaceOf(partPlaces);
  }, [partPlaces]);
  const select = (part: ItemSummary) => {
    if (partPlaces?.item === part.id) openPlaceOf(partPlaces);
    setSelected(part);
  };

  // Choosing a place, in the list's filter or on the photo side, shows it on both: its photo, and only the parts in it (issue 76).
  const choosePlace = (id: PickedId) => {
    setListPlace(id);
    setPlaceId(id || null);
    const inside = id ? withInner(locations, id) : null;
    if (inside && selected && !whereToLook(selected).some((l) => inside.has(l))) {
      setSelected(null);
      openedFor.current = null;
    }
  };

  // one step out: from an area to the photo with all the areas around it (issue 75)
  const outer = view?.area ? view.place : pathTo(locations, placeId).slice(-2, -1)[0];
  // Going out widens the list too, but only when the list is limited to something in there.
  const goOut = () => {
    if (!outer) return;
    if (listPlace && withInner(locations, outer.id).has(listPlace)) choosePlace(outer.id);
    else setPlaceId(outer.id);
  };

  return {
    selected, select, selectedStock: partPlaces?.stock ?? [],
    placeId, showPlace: setPlaceId, choosePlace, outer, goOut,
    view, image, homes: homes.data ?? [],
  };
}
export type PhotoSide = ReturnType<typeof usePhotoSide>;
