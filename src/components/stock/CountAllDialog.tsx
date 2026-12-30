import { useState } from 'react';
import { api } from '../../lib/api';
import { fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import { ActionModal, AmountInput, Field } from '../ui';
import { ByWeight } from './ByWeight';
import type { DialogProps } from './types';

const isCount = (v: string) => v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;

// The whole part, everywhere it is. Fields start empty, so each number is a real count.
export function CountAllDialog({ itemId, itemName, unitWeight, rows, onClose, onSaved }: DialogProps<'countAll'>) {
  const [counts, setCounts] = useState<Record<number, string>>({});   // by stock row
  const countOf = (id: number) => counts[id] ?? '';
  const put = (id: number, v: string) => setCounts((c) => ({ ...c, [id]: v }));
  return (
    <ActionModal title={`ספירה: ${itemName}`} button={rows.length ? 'שמירת הספירה' : 'נכון, אין מלאי'} onClose={onClose} onSaved={onSaved}
      disabled={!rows.every((s) => isCount(countOf(s.id)))}
      onSave={() => api.countItem(itemId, rows.map((s) => ({ stock: s.id, was: Number(s.quantity), quantity: Number(countOf(s.id)) })))}>
      <p className="muted">{rows.length ? 'כמה יש בכל מקום? 0 אם לא נשאר כלום.' : 'לפי המערכת אין מלאי של החלק הזה. אם מצאתם, סוגרים ומוסיפים אותו.'}</p>
      {rows.map((s) => (
        <div key={s.id}>
          <Field label={`${placeName(s.location_id, s.location_name)} · ${s.state_name}`}>
            <div className="inline qty-row">
              <AmountInput value={countOf(s.id)} onChange={(v) => put(s.id, v)} />
              <button type="button" onClick={() => put(s.id, fmtQty(s.quantity))}>כמו שרשום ({fmtQty(s.quantity)})</button>
            </div>
          </Field>
          <ByWeight unitWeight={unitWeight} onQty={(q) => put(s.id, String(q))} />
        </div>
      ))}
    </ActionModal>
  );
}
