import { useState } from 'react';
import { api } from '../../lib/api';
import { fmtQty } from '../../lib/format';
import { ActionModal, Field } from '../ui';
import { QuantityField } from './QuantityField';
import { StockTitle } from './StockTitle';
import type { DialogProps } from './types';
import { useQuantity } from './useQuantity';

export function RemoveDialog({ stock, onClose, onSaved }: DialogProps<'remove'>) {
  const quantity = useQuantity(fmtQty(stock.quantity), Number(stock.quantity));
  const [why, setWhy] = useState('');
  return (
    <ActionModal title="הורדה מהמלאי" button="הורדה" danger onClose={onClose} onSaved={onSaved}
      disabled={!quantity.isValid}
      onSave={() => api.removeStock(stock.id, quantity.amount, why || null)}>
      <StockTitle stock={stock} />
      <QuantityField label="כמה להוריד" quantity={quantity} unitWeight={stock.unit_weight_g} />
      <Field label="למה"><input value={why} onChange={(e) => setWhy(e.target.value)} placeholder="נגמר, נזרק, נשבר…" /></Field>
    </ActionModal>
  );
}
