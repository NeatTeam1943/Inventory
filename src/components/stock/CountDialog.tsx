import { useState } from 'react';
import { api } from '../../lib/api';
import { fmtQty } from '../../lib/format';
import { ActionModal, AmountInput, Field } from '../ui';
import { ByWeight } from './ByWeight';
import { StockTitle } from './StockTitle';
import type { DialogProps } from './types';

export function CountDialog({ stock, onClose, onSaved }: DialogProps<'count'>) {
  const [found, setFound] = useState(fmtQty(stock.quantity));
  const amount = Number(found);
  return (
    <ActionModal title="ספירה" button="שמירה" onClose={onClose} onSaved={onSaved}
      disabled={!(Number.isFinite(amount) && amount >= 0)}
      onSave={() => api.setCount(stock.id, amount)}>
      <StockTitle stock={stock} />
      <Field label="כמה ספרת?"><AmountInput value={found} onChange={setFound} /></Field>
      <ByWeight unitWeight={stock.unit_weight_g} onQty={(q) => setFound(String(q))} />
    </ActionModal>
  );
}
