import { useState } from 'react';
import { api } from '../../lib/api';
import { orNull, toPickedId, type PickedId } from '../../lib/forms';
import { canHold } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { Item, ItemHome } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import { ItemPicker } from '../ItemPicker';
import { PlacePicker } from '../PlacePicker';
import { ActionModal, Check, Field, Options } from '../ui';
import { HomeSelect } from './HomeSelect';
import { NewPartFields } from './NewPartFields';
import { QuantityField } from './QuantityField';
import type { DialogProps } from './types';
import { useNewPart } from './useNewPart';
import { useQuantity } from './useQuantity';

// New units. Without an `itemId` the part is picked here too, or made here when it is not in the list yet.
export function AddDialog({ itemId, homes: knownHomes, locationId, homeId, stateId, unitWeight, onClose, onSaved }: DialogProps<'add'>) {
  const { locations, states } = useSession();
  const picking = itemId == null;
  const [item, setItem] = useState<PickedId>(itemId ?? '');
  const quantity = useQuantity('1');
  const [to, setTo] = useState<PickedId>(locationId ?? knownHomes[0]?.location_id ?? '');
  const [home, setHome] = useState<PickedId>(homeId ?? '');
  const [state, setState] = useState<PickedId>(stateId ?? states.find((s) => s.is_default)?.id ?? '');
  const [note, setNote] = useState('');
  const items = useLoad(() => (picking ? api.items() : Promise.resolve([] as Item[])), []);
  const pickedHomes = useLoad(() => (picking && item !== '' ? api.homes({ item }) : Promise.resolve([] as ItemHome[])), [item]);

  const part = useNewPart(orNull(to) ?? undefined);
  const isNew = part.draft !== null;
  const [isHome, setIsHome] = useState(true);   // a new part usually lives where it is first put
  const mayBeHome = isNew && locations.find((l) => l.id === to)?.kind === 'storage';

  const homes = picking ? pickedHomes.data ?? [] : knownHomes;
  const placed = to !== '' && canHold(locations, to);
  const atHome = homes.some((h) => h.location_id === to);
  const save = async () => {
    const id = isNew ? await part.save(mayBeHome && isHome ? Number(to) : null) : Number(item);
    await api.addStock(id, Number(to), quantity.amount, orNull(state), atHome || isNew ? null : orNull(home), note || null);
  };
  return (
    <ActionModal title="הוספה למלאי" button="הוספה" onClose={onClose} onSaved={onSaved}
      disabled={!quantity.isValid || !placed || (isNew ? !part.isReady : item === '')}
      onSave={save}>
      {picking && !isNew && (
        <ItemPicker label="איזה חלק" items={items.data} error={items.error} value={item} onChange={setItem} onCreate={part.mayCreate ? part.start : undefined} />
      )}
      <NewPartFields part={part} />
      <QuantityField quantity={quantity} unitWeight={unitWeight ?? items.data?.find((i) => i.id === item)?.unit_weight_g} />
      <PlacePicker label="איפה זה עכשיו" value={to} onChange={setTo} kinds={['storage', 'temporary', 'competition']} homes={homes.map((h) => h.location_id)} />
      {mayBeHome && <Check className="new-home" checked={isHome} onChange={setIsHome}>זה המקום הקבוע שלו (הבית)</Check>}
      {!atHome && homes.length > 0 && placed && (
        <Field label="לאן זה שייך"><HomeSelect homes={homes} value={home} onChange={setHome} /></Field>
      )}
      <Field label="מצב">
        <select value={state} onChange={(e) => setState(toPickedId(e.target.value))}>
          <Options of={states.filter((s) => s.active)} />
        </select>
      </Field>
      <Field label="הערה ליומן (לא חובה)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="הגיע מהזמנה…" /></Field>
    </ActionModal>
  );
}
