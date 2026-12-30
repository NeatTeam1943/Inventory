import { useState } from 'react';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { kindLabel } from '../../lib/labels';
import { placeName } from '../../lib/placeNames';
import { isLoanPlace } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { Location, Stock } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { PlaceSelect } from '../PlaceSelect';
import { ErrorBox, Field, Modal } from '../ui';

const LAST = 'teamlay-take-to';   // where parts were taken to last time, in this browser
const PROJECTS = 'פרויקטים';
const GROUPS = [PROJECTS, kindLabel.temporary, kindLabel.competition];
const groupOf = (l: Location) => (l.is_project ? PROJECTS : kindLabel[l.kind]);
const byGroup = (x: Location, y: Location) => GROUPS.indexOf(groupOf(x)) - GROUPS.indexOf(groupOf(y));

const usableFirst = (x: Stock, y: Stock) =>
  Number(y.counts_as_usable) - Number(x.counts_as_usable) || x.item_name.localeCompare(y.item_name, 'he');

/** Taking parts out of a place: to which project, and how many of each. */
export function TakeDialog({ place, rows, onClose, onDone }: { place: Location; rows: Stock[]; onClose: () => void; onDone: () => void }) {
  const { locations } = useSession();
  const targets = locations.filter((l) => l.active && l.kind !== 'storage' && l.id !== place.id && !isLoanPlace(l)).sort(byGroup);
  const [to, setTo] = useState<PickedId>(() => {
    const last = Number(localStorage.getItem(LAST));
    return targets.some((l) => l.id === last) ? last : '';
  });
  const [parts] = useState(() => [...rows].sort(usableFirst));
  // by stock row: how many are still here, and how many to take
  const [left, setLeft] = useState<Record<number, number>>(() => Object.fromEntries(parts.map((s) => [s.id, Number(s.quantity)])));
  const [taking, setTaking] = useState<Record<number, string>>(() => {
    const only = parts.length === 1 ? parts[0] : null;
    return only ? { [only.id]: fmtQty(Math.min(1, Number(only.quantity))) } : {};
  });
  const a = useAction();
  const amountOf = (id: number) => Number(taking[id]) || 0;
  const put = (id: number, v: string) => setTaking((t) => ({ ...t, [id]: Number(v) > left[id] ? fmtQty(left[id]) : v }));
  const chosen = parts.filter((s) => amountOf(s.id) > 0);

  const save = () => a.run(async () => {
    localStorage.setItem(LAST, String(to));
    for (const s of chosen) {
      const amount = amountOf(s.id);
      await api.moveStock(s.id, amount, Number(to));
      // already moved: if a later part fails, pressing again must not take this one twice
      setLeft((l) => ({ ...l, [s.id]: l[s.id] - amount }));
      setTaking((t) => ({ ...t, [s.id]: '' }));
      onDone();
    }
  }, onClose);

  return (
    <Modal title={`לקחת מ${placeName(place)}`} onClose={onClose}>
      <Field label="לאיזה פרויקט">
        <PlaceSelect label="לאיזה פרויקט" empty="בחירה…" options={targets} value={to} onChange={setTo} groupOf={groupOf} />
      </Field>
      <ul className="take-list">
        {parts.map((s) => (
          <li key={s.id}>
            <div>
              {s.item_name}
              <div className="muted">
                יש {fmtQty(left[s.id])}
                {s.location_id !== place.id && <> · {placeName(s.location_id, s.location_name)}</>}
                {!s.counts_as_usable && <span className="bad"> · {s.state_name}</span>}
              </div>
            </div>
            <Stepper name={s.item_name} text={taking[s.id] ?? ''} max={left[s.id]} busy={a.busy} onChange={(v) => put(s.id, v)} />
          </li>
        ))}
      </ul>
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !to || chosen.length === 0} onClick={save}>{a.busy ? 'מעביר…' : 'העברה'}</button>
      </div>
    </Modal>
  );
}

function Stepper({ name, text, max, busy, onChange }: { name: string; text: string; max: number; busy: boolean; onChange: (v: string) => void }) {
  const amount = Number(text) || 0;
  const step = (by: number) => onChange(fmtQty(Math.max(0, amount + by)));
  return (
    <div className="stepper">
      <button type="button" aria-label={`פחות ${name}`} disabled={busy || !(amount > 0)} onClick={() => step(-1)}>−</button>
      <input type="number" inputMode="decimal" min="0" max={max} step="any" placeholder="0" aria-label={`כמה ${name}`}
        value={text} onChange={(e) => onChange(e.target.value)} />
      <button type="button" aria-label={`עוד ${name}`} disabled={busy || amount >= max} onClick={() => step(1)}>+</button>
    </div>
  );
}
