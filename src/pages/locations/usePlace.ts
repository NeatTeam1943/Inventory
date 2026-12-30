import { useState } from 'react';
import { api } from '../../lib/api';
import { withInner } from '../../lib/places';
import { useSession } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';

/** What is in a place, and what belongs to it. A place and everything inside it (its areas) are one page (issue 25). */
export function usePlace(id: number) {
  const { locations, reloadLookups } = useSession();
  const inside = withInner(locations, id);
  const ids = [...inside];
  const key = ids.join(',');
  const here = useLoad(() => api.stock({ location: ids }), [key], `place-stock:${key}`);
  const away = useLoad(() => api.stock({ home: ids, away: true }), [key], `place-away:${key}`);
  const homes = useLoad(() => api.homes({ location: ids }), [key], `place-homes:${key}`);
  const [area, setArea] = useState<number | null>(null);   // only what is in this area
  const [part, setPart] = useState<number | null>(null);   // only this part
  const stock = here.data ?? [];
  const inArea = area ? withInner(locations, area) : null;
  return {
    size: ids.length,
    isLoaded: here.data !== undefined,
    error: here.error,
    stock,
    shownStock: stock.filter((s) => (!part || s.item_id === part) && (!inArea || inArea.has(s.location_id))),
    awayHere: stock.filter((s) => s.is_away),
    /** belongs here, and is somewhere else */
    missing: (away.data ?? []).filter((s) => !inside.has(s.location_id)),
    homes: homes.data ?? [],
    area, setArea, part, setPart,
    showAll: () => { setPart(null); setArea(null); },
    reload: () => { here.reload(); away.reload(); reloadLookups(); },
  };
}
export type Place = ReturnType<typeof usePlace>;
