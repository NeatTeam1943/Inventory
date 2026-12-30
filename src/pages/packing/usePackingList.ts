import { useMemo } from 'react';
import { api } from '../../lib/api';
import { roundOf } from '../../lib/packing';
import type { PackingContainer, PackingItem } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import { useTicks } from './useTicks';

export const lineKey = (i: PackingItem) => `i${i.id}`;
export const boxKey = (c: PackingContainer) => `c${c.location_id}`;
const countChecked = (items: PackingItem[] | undefined) => (items ?? []).filter((i) => i.checked).length;

/** Everything about one checklist, with the ticks that are still on their way to the server. */
export function usePackingList(id: number) {
  const list = useLoad(() => api.packingList(id), [id]);
  const savedItems = useLoad(() => api.packingItems(id), [id]);
  const savedBoxes = useLoad(() => api.packingContainers(id), [id]);
  const loans = useLoad(() => api.loans(id), [id]);
  const borrowed = useLoad(() => api.borrowed(id), [id]);
  const losses = useLoad(() => api.losses(id), [id]);
  const reload = () => [list, savedItems, savedBoxes, loans, borrowed, losses].forEach((x) => x.reload());

  const action = useAction();
  const { ticks, ...ticking } = useTicks({ saved: [savedItems.data, savedBoxes.data], onError: action.setError, reload });

  const packingOut = !!list.data && roundOf(list.data).isPackingOut;
  const items = useMemo(() => savedItems.data?.map((i) => {
    const on = ticks.get(lineKey(i));
    return on === undefined || on === i.checked ? i : { ...i, checked: on, ...(on && packingOut && { missing: 0, lost: 0 }) };
  }), [savedItems.data, ticks, packingOut]);
  const boxes = useMemo(() => savedBoxes.data?.map((c) => ({ ...c, checked: ticks.get(boxKey(c)) ?? c.checked })), [savedBoxes.data, ticks]);

  return {
    list: list.data,
    listError: list.error,
    items,
    boxes,
    loans: loans.data ?? [],
    borrowed: borrowed.data ?? [],
    losses: losses.data ?? [],
    error: action.error ?? savedItems.error ?? loans.error ?? borrowed.error ?? losses.error,
    /** how many more are ticked here than the server counted */
    justTicked: countChecked(items) - countChecked(savedItems.data),
    action,
    reload,
    ...ticking,
  };
}
export type Packing = ReturnType<typeof usePackingList>;
