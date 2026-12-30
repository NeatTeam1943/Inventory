import { useState } from 'react';
import { api } from '../../lib/api';
import { ActionModal, Field } from '../ui';
import { StockTitle } from './StockTitle';
import type { DialogProps } from './types';

export function NotesDialog({ stock, onClose, onSaved }: DialogProps<'notes'>) {
  const [note, setNote] = useState(stock.notes ?? '');
  return (
    <ActionModal title="הערה על היחידות" button="שמירה" onClose={onClose} onSaved={onSaved} onSave={() => api.setStockNotes(stock.id, note)}>
      <StockTitle stock={stock} />
      <Field label="הערה"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} /></Field>
    </ActionModal>
  );
}
