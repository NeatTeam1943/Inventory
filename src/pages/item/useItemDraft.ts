import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { useSession } from '../../lib/session';
import type { Item } from '../../lib/types';

const BLANK: Partial<Item> = { name: '', teams: [], active: true };
const COUNT_DAYS = { min: 1, max: 730 };

function checkCountDays(days: number | null) {
  if (days !== null && !(Number.isInteger(days) && days >= COUNT_DAYS.min && days <= COUNT_DAYS.max)) throw new Error('ספירה כל 1 עד 730 ימים, במספר שלם');
}

export type SetField = <K extends keyof Item>(field: K, value: Item[K] | null) => void;

/** The part that was just saved with "save and another one". The next one starts with its type and teams. */
export interface Previous { id: number; name: string; item_type_id?: number; teams?: string[] }

/** The part as it is in the form. `id` is null for a new part. */
export function useItemDraft(id: number | null) {
  const { itemTypes, locations, me, can } = useSession();
  const { key: visit, state } = useLocation();
  const [params] = useSearchParams();
  const previous = id ? null : (state as { previous?: Previous } | null)?.previous ?? null;
  const [draft, setDraft] = useState<Partial<Item>>(BLANK);
  const [home, setHome] = useState<PickedId>('');   // of a new part; the homes of a saved one are in HomesEditor
  const [savedDays, setSavedDays] = useState<number | null>(null);
  const madeId = useRef<number>();   // made already, and a later step failed: the next try must not make a second one

  const startNew = () => {
    const place = locations.find((l) => l.id === Number(params.get('home')) && l.kind === 'storage' && l.active);
    const placeTeams = place?.team_id ? [place.team_id] : [];
    const ownTeam = me?.team ? [me.team] : [];   // who edits only for their own team can't choose another
    setDraft({
      ...BLANK,
      item_type_id: previous?.item_type_id ?? itemTypes[0]?.id,
      teams: previous?.teams ?? (can('inventory.edit_all') ? placeTeams : ownTeam),
    });
    setHome(place?.id ?? '');
    setSavedDays(null);
    madeId.current = undefined;
  };

  useEffect(() => {
    if (id) api.item(id).then((item) => { if (item) { setDraft(item); setSavedDays(item.count_interval_days); } });
    else startNew();
    // only when the part changes, or another new one starts: a background refresh must not overwrite what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, visit]);

  const set: SetField = (field, value) => setDraft((d) => ({ ...d, [field]: value }));

  /** Saves the part, with its home if it is a new one, and tells its id. */
  const save = async (): Promise<number> => {
    const days = draft.count_interval_days ?? null;
    checkCountDays(days);
    const savedId = await api.saveItem(id ? draft : { ...draft, id: madeId.current });
    if (!id) madeId.current = savedId;
    if (days !== savedDays) { await api.setItemCountInterval(savedId, days); setSavedDays(days); }
    if (!id && home !== '') await api.setHome(savedId, home, null, null, null);
    return savedId;
  };
  return { draft, set, save, home, setHome, previous, visit };
}
