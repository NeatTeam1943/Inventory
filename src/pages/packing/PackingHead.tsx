import { useNavigate } from 'react-router-dom';
import { Badge, MoreActions } from '../../components/ui';
import { api } from '../../lib/api';
import { ask, type Question } from '../../lib/ask';
import { fmtDateTime } from '../../lib/format';
import { packingStatusLabel } from '../../lib/labels';
import { nextStep, type Round } from '../../lib/packing';
import { useSession } from '../../lib/session';
import type { PackingList } from '../../lib/types';
import type { Packing } from './usePackingList';

/** The list's name and state, and the buttons that act on all of it. */
export function PackingHead({ list, round, packing, editable, onClose, onAddBox, onAddItem }: {
  list: PackingList; round: Round; packing: Packing; editable: boolean;
  onClose: () => void; onAddBox: () => void; onAddItem: () => void;
}) {
  const { can, reloadLookups } = useSession();
  const nav = useNavigate();
  const { action, reload } = packing;
  const { isReturn } = round;
  const step = nextStep[list.status];
  const manages = can(isReturn ? 'inventory.move' : 'inventory.pack');
  const remove = async (question: Question) => await ask(question) && action.run(async () => { await api.deletePackingList(list.id); await reloadLookups(); }, () => nav('/packing'));
  return (
    <div className="page-head">
      <div>
        <h1>{list.name} {list.is_template && <Badge>תבנית</Badge>}</h1>
        {!list.is_template && (
          <div className="chips">
            <Badge color={round.isLocked ? '#2e7d32' : undefined}>{isReturn ? (round.isLocked ? 'ההחזרה הסתיימה' : 'מחזירים למקום') : packingStatusLabel[list.status]}</Badge>
            {list.status_changed_at && <span className="muted">{fmtDateTime(list.status_changed_at)}</span>}
            <span className="muted">{list.checked_count + packing.justTicked}/{list.item_count} מסומנים</span>
          </div>
        )}
      </div>
      <div className="actions">
        {manages && !list.is_template && step && (
          <>
            <button className="primary" data-tour="next-step" disabled={action.busy || !packing.items || !packing.boxes} onClick={onClose}>{isReturn ? 'סיום ההחזרה' : step.label}</button>
            {list.status === 'packed_home' && (
              <button disabled={action.busy} onClick={async () => await ask({ title: 'להחזיר הכל למקום בבת אחת, בלי צ׳קליסט?', yes: 'להחזיר הכל' }) && action.run(() => api.setPackingStatus(list.id, 'unpacked'), reload)}>להחזיר הכל בבת אחת</button>
            )}
            {step.back && <button disabled={action.busy} onClick={() => action.run(() => api.setPackingStatus(list.id, step.back!.to), reload)}>{step.back.label}</button>}
          </>
        )}
        {editable && <button onClick={onAddBox}>+ ארגז</button>}
        {editable && <button onClick={onAddItem}>+ פריט</button>}
        {isReturn && round.isUnpacking && manages && (
          <button disabled={action.busy} onClick={() => remove({ title: 'לבטל את הצ׳קליסט?', note: 'מה שכבר סומן נשאר במקומו.', yes: 'ביטול הצ׳קליסט', danger: true })}>ביטול הצ׳קליסט</button>
        )}
        {!isReturn && can('inventory.pack') && (
          <MoreActions>
            <button className="danger" disabled={action.busy} onClick={() => remove(deleteQuestion(list, round))}>{list.is_template ? 'מחיקת התבנית' : 'מחיקת הצ׳קליסט'}</button>
          </MoreActions>
        )}
      </div>
    </div>
  );
}

function deleteQuestion(list: PackingList, round: Round): Question {
  const inBoxes = round.isEvent && !round.isOver && !(round.isPackingOut && list.checked_count === 0);
  return {
    title: `למחוק את "${list.name}"?`, yes: 'מחיקה', danger: true,
    note: 'אי אפשר לבטל מחיקה.' + (inBoxes ? '\nמה שנארז יירשם במערכת כאילו חזר למקום שלו.' : ''),
  };
}
