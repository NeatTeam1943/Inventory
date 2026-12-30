import { useState } from 'react';
import { ActionModal, Field } from '../../components/ui';
import { api } from '../../lib/api';
import type { PackingList } from '../../lib/types';

/** A new checklist or template: empty, or a copy of `from`. */
export function NewListDialog({ from, template, onClose, onCreated }: { from?: PackingList; template: boolean; onClose: () => void; onCreated: (id: number) => void }) {
  const [name, setName] = useState('');
  const [leaving, setLeaving] = useState('');
  const [returning, setReturning] = useState('');
  const title = template ? 'תבנית חדשה' : from ? `צ׳קליסט מתוך "${from.name}"` : 'צ׳קליסט חדש';
  const create = async () => {
    const dates = [leaving || null, returning || null] as const;
    onCreated(await (from
      ? api.copyPackingList(from.id, name, ...dates)
      : api.savePackingList({ name, event_date: dates[0], return_date: dates[1], is_template: template })));
  };
  return (
    <ActionModal title={title} button="יצירה" disabled={!name} onSave={create} onClose={onClose}>
      <Field label="שם"><input value={name} onChange={(e) => setName(e.target.value)} placeholder={template ? 'ציוד קבוע לתחרות' : 'מחוזי 1, יום גיוסים…'} /></Field>
      {!template && (
        <div className="grid2">
          <Field label="מתי יוצאים"><input type="date" value={leaving} onChange={(e) => setLeaving(e.target.value)} /></Field>
          <Field label="חוזרים לסדנה"><input type="date" value={returning} onChange={(e) => setReturning(e.target.value)} /></Field>
        </div>
      )}
    </ActionModal>
  );
}
