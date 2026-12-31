import { useState } from 'react';
import { api, ApiError } from '../../lib/api';
import { ask } from '../../lib/ask';
import { fmtQty } from '../../lib/format';
import { fateOfTheRest, isOpen, nextStep, roundOf } from '../../lib/packing';
import { useSession } from '../../lib/session';
import type { PackingContainer, PackingItem } from '../../lib/types';
import { boxKey, lineKey, type Packing } from './usePackingList';

/** Something is not ticked: the person sees what, and may go on anyway. */
// mayBeLost: the way back, where an unticked part may be a lost one
export interface Warning { title: string; items: PackingItem[]; boxes?: PackingContainer[]; notes: string[]; ok: string; go: () => Promise<unknown>; mayBeLost?: boolean }

const LOST = 'אם משהו אבד, אפשר לסמן את זה עכשיו והוא יירד מהמלאי.';
const USED_UP = 'אם משהו נגמר או אבד, מעדכנים את הכמות בדף החלק.';

/** How many are missing in the cabinet a part is taken from, when that is why the tick was refused. */
function missingIn(error: unknown): number | null {
  const short = error instanceof ApiError && /^short:([\d.]+)$/.exec(error.detail ?? '');
  return short ? Number(short[1]) : null;
}

/** Ticking parts and boxes and closing a round, each with its warning when something is missing.
 *  `leaving`: what to remember before going home, if there is something. */
export function useWarnedChecks({ list, items, boxes, action, reload, tick, forget, afterTicks }: Packing, leaving: string) {
  const [warning, setWarning] = useState<Warning | null>(null);

  const { reloadLookups } = useSession();
  /** A part in no box goes to a place of the list itself, which the first tick makes. */
  const save = async (i: PackingItem, on: boolean, force = false) => {
    await api.setPackingCheck(i.id, on, force);
    if (i.container_location_id === null) void reloadLookups();
  };
  const checkItem = (i: PackingItem, on: boolean) => tick(lineKey(i), on, async () => {
    try { await save(i, on); }
    catch (e) {
      const missing = missingIn(e);
      if (missing === null) throw e;
      forget(lineKey(i));
      const have = i.quantity - i.lent - missing;
      setWarning({
        title: 'אין מספיק במקום המקור', items: [],
        notes: [have > 0 ? `${i.item_name}: יש רק ${fmtQty(have)} מתוך ${fmtQty(have + missing)}.` : `${i.item_name}: לא נשאר מה לקחת.`],
        ok: have > 0 ? 'לארוז את מה שיש' : 'להמשיך בלי הפריט', go: () => save(i, true, true),
      });
    }
  });

  const checkBox = (box: PackingContainer, on: boolean) => {
    if (!list) return;
    const open = (items ?? []).filter((i) => i.container_location_id === box.location_id && isOpen(i));
    if (!on || open.length === 0) { tick(boxKey(box), on, () => api.setContainerCheck(list.id, box.location_id, on)); return; }
    const round = roundOf(list);
    setWarning({
      title: `לסמן את "${box.name}" בכל זאת?`, items: open,
      // in the later rounds only the box is ticked; its parts can still be ticked after it
      notes: round.isPackingOut ? [fateOfTheRest(round), USED_UP] : ['הארגז יסומן, והפריטים האלה יישארו לא מסומנים.'],
      ok: 'לסמן בכל זאת', go: () => afterTicks(() => api.setContainerCheck(list.id, box.location_id, true, true)),
    });
  };

  const closeRound = async () => {
    const step = list && nextStep[list.status];
    if (!step) return;
    const round = roundOf(list);
    const openItems = round.isLocked ? [] : (items ?? []).filter(isOpen);
    const openBoxes = round.isLocked || round.isReturn ? [] : (boxes ?? []).filter((c) => !c.checked && !c.stayed);
    const mayBeLost = round.isEvent && !round.isPackingOut && openItems.length > 0;
    if (openItems.length === 0 && openBoxes.length === 0) {
      const title = (round.isReturn ? 'לסיים את ההחזרה' : step.label) + '?';
      if (await ask({ title, note: leaving, yes: 'כן, להמשיך' })) void action.run(() => afterTicks(() => api.setPackingStatus(list.id, step.to)), reload);
      return;
    }
    setWarning({
      title: 'עוד לא הכל מסומן', items: openItems, boxes: openBoxes,
      notes: [
        ...(openItems.length > 0 ? [fateOfTheRest(round), mayBeLost ? LOST : USED_UP] : []),
        ...(round.isPackingOut && openBoxes.length > 0 ? ['ארגז לא מסומן שאין בו כלום יירשם "לא נלקח", ולא נחפש אותו בדרך חזרה.'] : []),
        ...(leaving ? [leaving] : []),
      ],
      mayBeLost, ok: 'להמשיך בכל זאת', go: () => afterTicks(() => api.setPackingStatus(list.id, step.to, true)),
    });
  };

  return { warning, dismiss: () => setWarning(null), checkItem, checkBox, closeRound };
}
