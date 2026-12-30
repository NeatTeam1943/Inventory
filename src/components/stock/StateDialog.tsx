import { useState } from 'react';
import { api } from '../../lib/api';
import { toPickedId, type PickedId } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { useSession } from '../../lib/session';
import { ActionModal, Field, Options } from '../ui';
import { QuantityField } from './QuantityField';
import { StockTitle } from './StockTitle';
import type { DialogProps } from './types';
import { useQuantity } from './useQuantity';

export function StateDialog({ stock, onClose, onSaved }: DialogProps<'state'>) {
  const { states } = useSession();
  const quantity = useQuantity(fmtQty(stock.quantity), Number(stock.quantity));
  const [state, setState] = useState<PickedId>('');
  const [note, setNote] = useState('');
  return (
    <ActionModal title="שינוי מצב" button="שמירה" onClose={onClose} onSaved={onSaved}
      disabled={!quantity.isValid || !state}
      onSave={() => api.changeState(stock.id, quantity.amount, Number(state), note || null)}>
      <StockTitle stock={stock} />
      <QuantityField label="כמה יחידות" quantity={quantity} unitWeight={stock.unit_weight_g} />
      <Field label="מצב חדש">
        <select value={state} onChange={(e) => setState(toPickedId(e.target.value))}>
          <option value="">בחירה…</option>
          <Options of={states.filter((s) => s.active && s.id !== stock.state_id)} />
        </select>
      </Field>
      <Field label="הערה (מה קרה?)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </ActionModal>
  );
}
