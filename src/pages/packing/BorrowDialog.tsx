import { useState } from 'react';
import { ActionModal, Field } from '../../components/ui';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { HowMany } from './HowMany';

/** Something we took from another team: a part we also have, or anything else. */
export function BorrowDialog({ listId, onClose, onDone }: { listId: number; onClose: () => void; onDone: () => void }) {
  const items = useLoad(() => api.summary(), [], 'summary');
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [who, setWho] = useState('');
  const [note, setNote] = useState('');
  return (
    <ActionModal title="לקחנו מקבוצה אחרת" button="שמירה" disabled={!name.trim() || !who.trim() || !(Number(qty) > 0)}
      onSave={() => api.borrow(listId, name, Number(qty), who, note || null)} onSaved={() => { onDone(); onClose(); }} onClose={onClose}>
      <Field label="מה לקחנו">
        <input value={name} onChange={(e) => setName(e.target.value)} list="borrow-names" maxLength={80} placeholder="שם חלק מהמלאי, או כל דבר אחר" />
      </Field>
      <datalist id="borrow-names">{(items.data ?? []).map((i) => <option key={i.id} value={i.name} />)}</datalist>
      <div className="grid2">
        <HowMany value={qty} onChange={setQty} />
        <Field label="מאיזו קבוצה"><input value={who} onChange={(e) => setWho(e.target.value)} maxLength={80} placeholder="מספר קבוצה / שם" /></Field>
      </div>
      <Field label="הערה"><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
    </ActionModal>
  );
}
