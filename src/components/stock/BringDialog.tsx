import { useState } from 'react';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import type { Stock } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import { ItemPicker } from '../ItemPicker';
import { ActionModal, Field } from '../ui';
import { QuantityField } from './QuantityField';
import type { DialogProps } from './types';
import { useQuantity } from './useQuantity';

// what can be used first, and out of those what is in a cabinet first
const bestFirst = (x: Stock, y: Stock) =>
  Number(y.counts_as_usable) - Number(x.counts_as_usable) || Number(y.location_kind === 'storage') - Number(x.location_kind === 'storage');

// Into a robot or project: units that already exist move here, nothing is created.
export function BringDialog({ locationId, locationName, onClose, onSaved }: DialogProps<'bring'>) {
  const [item, setItem] = useState<PickedId>('');
  const [source, setSource] = useState<number | null>(null);
  const items = useLoad(() => api.summary(), []);
  const stock = useLoad(() => (item !== '' ? api.stock({ item }) : Promise.resolve([] as Stock[])), [item]);
  const loaded = item !== '' && stock.data !== undefined && (stock.data.length === 0 || stock.data[0].item_id === item);
  // where the picked part is now, outside this place
  const rows = (stock.data ?? []).filter((s) => s.item_id === item && s.location_id !== locationId).sort(bestFirst);
  const from = rows.find((s) => s.id === source) ?? rows[0];
  const quantity = useQuantity('1', from ? Number(from.quantity) : 0);
  const pickItem = (id: PickedId) => { setItem(id); setSource(null); quantity.startAgain(); };
  const pickSource = (id: number) => { setSource(id); quantity.startAgain(); };
  return (
    <ActionModal title={`העברת חלק ל${locationName}`} button="העברה לכאן" onClose={onClose} onSaved={onSaved}
      disabled={!from || !quantity.isValid}
      onSave={() => api.moveStock(from.id, quantity.amount, locationId)}>
      <ItemPicker label="איזה חלק" items={items.data} error={items.error ?? stock.error} value={item} onChange={pickItem} />
      {loaded && rows.length === 0 && <p className="muted">אין מלאי של החלק הזה במקום אחר.</p>}
      {from && (
        <>
          <Field label="מאיפה">
            <select value={from.id} onChange={(e) => pickSource(Number(e.target.value))}>
              {rows.map((s) => <option key={s.id} value={s.id}>{placeName(s.location_id, s.location_name)} · {s.state_name} ({fmtQty(s.quantity)})</option>)}
            </select>
          </Field>
          <QuantityField key={from.id} quantity={quantity} unitWeight={from.unit_weight_g} where="שם" />
        </>
      )}
    </ActionModal>
  );
}
