import { useState } from 'react';
import { ItemPicker } from '../../components/ItemPicker';
import { ActionModal, Field } from '../../components/ui';
import { api } from '../../lib/api';
import { orNull, toPickedId, type PickedId } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import type { PackingContainer, PackingItem } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import { HowMany } from './HowMany';

/** A line of the list: a new one (`box`: the box it was opened from), or `value` to change. */
export function PackingItemDialog({ listId, value, box: openedFrom, containers, onClose, onDone }: {
  listId: number; value: PackingItem | null; box?: number; containers: PackingContainer[]; onClose: () => void; onDone: () => void;
}) {
  const items = useLoad(() => api.summary(), [], 'summary');
  const [item, setItem] = useState<PickedId>(value?.item_id ?? '');
  const [qty, setQty] = useState(value ? fmtQty(value.quantity) : '1');
  const [source, setSource] = useState<PickedId>(value?.source_location_id ?? '');
  const [box, setBox] = useState<PickedId>(value ? value.container_location_id ?? '' : openedFrom ?? containers[0]?.location_id ?? '');
  const [cell, setCell] = useState(value?.cell ?? '');
  const stock = useLoad(() => (item ? api.stock({ item }) : Promise.resolve([])), [item]);
  const stored = (stock.data ?? []).filter((s) => s.location_kind === 'storage');
  const cabinets = [...new Map(stored.map((s) => [s.location_id, s])).values()];
  const done = () => { onDone(); onClose(); };
  const save = () => api.savePackingItem({
    id: value?.id, list_id: listId, item_id: Number(item), quantity: Number(qty),
    source_location_id: orNull(source), container_location_id: orNull(box), cell: cell || null,
  });
  return (
    <ActionModal title={value ? 'עריכת פריט' : 'פריט לאריזה'} button="שמירה" disabled={!item || !(Number(qty) > 0)}
      onSave={save} onSaved={done} onClose={onClose}
      more={({ busy, run }) => value && <button className="danger" disabled={busy} onClick={() => run(() => api.deletePackingItem(value.id), done)}>הסרה</button>}>
      <ItemPicker label="חלק" items={items.data} error={items.error} value={item} onChange={setItem} />
      <div className="grid2">
        <HowMany value={qty} onChange={setQty} />
        <Field label="מאיפה לוקחים">
          <select value={source} onChange={(e) => setSource(toPickedId(e.target.value))}>
            <option value="">מכל ארון</option>
            {cabinets.map((s) => <option key={s.location_id} value={s.location_id}>{placeName(s.location_id)} ({fmtQty(s.quantity)})</option>)}
          </select>
        </Field>
        <Field label="לאיזה ארגז">
          <select value={box} onChange={(e) => setBox(toPickedId(e.target.value))}>
            <option value="">בלי ארגז</option>
            {containers.map((c) => <option key={c.location_id} value={c.location_id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="תא (לא חובה)"><input value={cell} onChange={(e) => setCell(e.target.value)} /></Field>
      </div>
      {source !== '' && <p className="muted">ב-{placeName(source)}</p>}
    </ActionModal>
  );
}
