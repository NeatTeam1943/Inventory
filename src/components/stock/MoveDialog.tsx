import { useState } from 'react';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { canHold } from '../../lib/places';
import { useSession } from '../../lib/session';
import { PlacePicker } from '../PlacePicker';
import { ActionModal, Field } from '../ui';
import { QuantityField } from './QuantityField';
import { ReturnPlanFields, useReturnPlan } from './ReturnPlan';
import { StockTitle } from './StockTitle';
import type { DialogProps } from './types';
import { useQuantity } from './useQuantity';

export function MoveDialog({ stock, onClose, onSaved }: DialogProps<'move'>) {
  const { locations } = useSession();
  const quantity = useQuantity(fmtQty(stock.quantity), Number(stock.quantity));
  const [to, setTo] = useState<PickedId>('');
  const [note, setNote] = useState('');
  const plan = useReturnPlan();
  const ready = to !== '' && canHold(locations, to, [stock.location_id]);
  const leavesHome = ready && stock.home_location_id && stock.home_location_id !== to;
  return (
    <ActionModal title="הזזה למקום אחר" button="הזזה" onClose={onClose} onSaved={onSaved}
      disabled={!quantity.isValid || !ready || plan.isPast}
      onSave={() => api.moveStock(stock.id, quantity.amount, Number(to), note || null, plan.until || null, plan.reason || null)}>
      <StockTitle stock={stock} />
      <QuantityField quantity={quantity} unitWeight={stock.unit_weight_g} />
      <PlacePicker label="לאן" value={to} onChange={setTo} exclude={[stock.location_id]} homes={stock.home_location_id ? [stock.home_location_id] : []} />
      {leavesHome && <ReturnPlanFields plan={plan} example="רובוט 2026, תחרות…" />}
      <Field label="הערה ליומן (לא חובה)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </ActionModal>
  );
}
