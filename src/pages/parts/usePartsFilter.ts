import { useMemo, useState } from 'react';
import type { PickedId } from '../../lib/forms';
import { isDue } from '../../lib/format';
import { whereToLook, withInner } from '../../lib/places';
import { useSession } from '../../lib/session';
import { GENERAL } from '../../lib/teams';
import type { ItemSummary } from '../../lib/types';
import { hasStatus, type PartStatus } from './partStatus';
import { useTeamFilter } from './useTeamFilter';

const has = (text: string | null, q: string) => (text ?? '').toLowerCase().includes(q.toLowerCase());

/** What the list of parts is limited to, and the parts that are left. */
export function usePartsFilter(parts: ItemSummary[] | undefined) {
  const { locations } = useSession();
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [place, setPlace] = useState<PickedId>('');
  const [teamIds, setTeamIds] = useTeamFilter();
  const [status, setStatus] = useState<PartStatus | ''>('');
  const [toCount, setToCount] = useState(false);
  const [showInactive, setShowInactive] = useState(false);

  const inPlace = useMemo(() => (place ? withInner(locations, place) : null), [place, locations]);
  const rows = useMemo(() => {
    const ofTeams = (p: ItemSummary) => (p.teams.length ? p.teams.some((t) => teamIds.includes(t)) : teamIds.includes(GENERAL));
    return (parts ?? []).filter((p) =>
      (showInactive || p.active)
      && (!search || has(p.name, search) || has(p.sku, search))
      && (!type || p.item_type_id === Number(type))
      && (!inPlace || whereToLook(p).some((l) => inPlace.has(l)))
      && (!teamIds.length || ofTeams(p))
      && (!toCount || isDue(p.next_count_due))
      && (!status || hasStatus(p, status)));
  }, [parts, search, type, inPlace, teamIds, status, toCount, showInactive]);

  return {
    rows,
    dueCount: (parts ?? []).filter((p) => p.active && isDue(p.next_count_due)).length,
    search, setSearch, type, setType, teamIds, setTeamIds,
    /** the place whose parts are listed; `inPlace` is it and everything inside it */
    place, setPlace, inPlace,
    status, setStatus, toCount, setToCount, showInactive, setShowInactive,
  };
}
export type PartsFilter = ReturnType<typeof usePartsFilter>;
