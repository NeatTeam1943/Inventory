import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Item } from '../../lib/types';

const BLANK: Partial<Item> = { name: '', teams: [], active: true };
const COUNT_DAYS = { min: 1, max: 730 };

function checkCountDays(days: number | null) {
  if (days !== null && !(Number.isInteger(days) && days >= COUNT_DAYS.min && days <= COUNT_DAYS.max)) throw new Error('ספירה כל 1 עד 730 ימים, במספר שלם');
}

export type SetField = <K extends keyof Item>(field: K, value: Item[K] | null) => void;

/** The part as it is in the form. `id` is null for a new part. */
export function useItemDraft(id: number | null) {
  const { itemTypes, me, can } = useSession();
  const [draft, setDraft] = useState<Partial<Item>>(BLANK);
  const [savedDays, setSavedDays] = useState<number | null>(null);

  useEffect(() => {
    if (id) api.item(id).then((item) => { if (item) { setDraft(item); setSavedDays(item.count_interval_days); } });
    else setDraft({ ...BLANK, item_type_id: itemTypes[0]?.id, teams: !can('inventory.edit_all') && me?.team ? [me.team] : [] });
    // only when the part changes: a background refresh must not overwrite what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const set: SetField = (field, value) => setDraft((d) => ({ ...d, [field]: value }));

  /** Saves the part and tells its id. */
  const save = async (): Promise<number> => {
    const days = draft.count_interval_days ?? null;
    checkCountDays(days);   // before saving: a new part must not be created twice because of a second try
    const savedId = await api.saveItem(draft);
    if (days !== savedDays) { await api.setItemCountInterval(id ?? savedId, days); setSavedDays(days); }
    return savedId;
  };
  return { draft, set, save };
}
