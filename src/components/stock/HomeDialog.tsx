import { useState } from 'react';
import { api } from '../../lib/api';
import { orNull, type PickedId } from '../../lib/forms';
import { ActionModal, Field } from '../ui';
import { HomeSelect } from './HomeSelect';
import { StockTitle } from './StockTitle';
import type { DialogProps } from './types';

export function HomeDialog({ stock, homes, onClose, onSaved }: DialogProps<'home'>) {
  const [home, setHome] = useState<PickedId>(stock.home_location_id ?? '');
  return (
    <ActionModal title="לאן זה שייך?" button="שמירה" onClose={onClose} onSaved={onSaved} onSave={() => api.setStockHome(stock.id, orNull(home))}>
      <StockTitle stock={stock} />
      <Field label="בית"><HomeSelect homes={homes} value={home} onChange={setHome} /></Field>
    </ActionModal>
  );
}
