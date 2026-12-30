import { useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui';
import { api } from '../../lib/api';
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
  const { can } = useSession();
  const nav = useNavigate();
  const { action, reload } = packing;
  const { isReturn } = round;
  const step = nextStep[list.status];
  const manages = can(isReturn ? 'inventory.move' : 'inventory.pack');
  const remove = (question: string) => window.confirm(question) && action.run(() => api.deletePackingList(list.id), () => nav('/packing'));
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
              <button disabled={action.busy} onClick={() => window.confirm('להחזיר הכל למקום בבת אחת, בלי צ׳קליסט?') && action.run(() => api.setPackingStatus(list.id, 'unpacked'), reload)}>להחזיר הכל בבת אחת</button>
            )}
            {step.back && <button disabled={action.busy} onClick={() => action.run(() => api.setPackingStatus(list.id, step.back!.to), reload)}>{step.back.label}</button>}
          </>
        )}
        {editable && <button onClick={onAddBox}>+ ארגז</button>}
        {editable && <button onClick={onAddItem}>+ פריט</button>}
        {isReturn && round.isUnpacking && manages && (
          <button disabled={action.busy} onClick={() => remove('לבטל את הצ׳קליסט? מה שכבר סומן נשאר במקומו.')}>ביטול הצ׳קליסט</button>
        )}
        {!isReturn && can('inventory.pack') && list.item_count === 0 && (
          <button className="danger" onClick={() => remove(`למחוק את "${list.name}"?`)}>מחיקה</button>
        )}
      </div>
    </div>
  );
}
