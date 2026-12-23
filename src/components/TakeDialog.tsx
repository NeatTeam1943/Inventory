import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { fmtQty, kindLabel, placeName } from '../lib/labels';
import type { Location, Stock } from '../lib/types';
import { ErrorBox, Field, Modal, useAction } from './ui';

const LAST = 'teamlay-take-to';
const lentPlace = (l: Location) => l.name.startsWith('השאלה: ');   // filled by lending, not by hand

/** Taking parts out of a place: to which project, and how many of each. */
export function TakeDialog({ place, rows, onClose, onDone }: { place: Location; rows: Stock[]; onClose: () => void; onDone: () => void }) {
  const { locations } = useSession();
  const targets = locations.filter((l) => l.active && l.kind !== 'storage' && l.id !== place.id && !lentPlace(l));
  const groups = [
    { label: 'פרויקטים', list: targets.filter((l) => l.is_project) },
    { label: kindLabel.temporary, list: targets.filter((l) => l.kind === 'temporary' && !l.is_project) },
    { label: kindLabel.competition, list: targets.filter((l) => l.kind === 'competition') },
  ].filter((g) => g.list.length > 0);
  const [to, setTo] = useState<number | ''>(() => {
    const last = Number(localStorage.getItem(LAST));
    return targets.some((l) => l.id === last) ? last : '';
  });
  const [parts] = useState(() => [...rows].sort((x, y) => Number(y.counts_as_usable) - Number(x.counts_as_usable) || x.item_name.localeCompare(y.item_name, 'he')));
  const [left, setLeft] = useState<Record<number, number>>(() => Object.fromEntries(parts.map((s) => [s.id, Number(s.quantity)])));
  const [qty, setQty] = useState<Record<number, string>>(() => (parts.length === 1 ? { [parts[0].id]: fmtQty(Math.min(1, Number(parts[0].quantity))) } : {}));
  const a = useAction();
  const put = (id: number, v: string) => setQty((q) => ({ ...q, [id]: Number(v) > left[id] ? fmtQty(left[id]) : v }));
  const step = (id: number, d: number) => put(id, fmtQty(Math.max(0, (Number(qty[id]) || 0) + d)));
  const chosen = parts.filter((s) => Number(qty[s.id]) > 0);

  const save = () => a.run(async () => {
    localStorage.setItem(LAST, String(to));
    for (const s of chosen) {
      const n = Number(qty[s.id]);
      await api.moveStock(s.id, n, Number(to), null, null, null);
      // already moved: if a later part fails, pressing again must not take this one twice
      setLeft((l) => ({ ...l, [s.id]: l[s.id] - n }));
      setQty((q) => ({ ...q, [s.id]: '' }));
      onDone();
    }
  }, onClose);

  return (
    <Modal title={`לקחת מ${placeName(place)}`} onClose={onClose}>
      <Field label="לאיזה פרויקט">
        <select value={to} onChange={(e) => setTo(e.target.value ? Number(e.target.value) : '')}>
          <option value="">בחירה…</option>
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.list.map((l) => <option key={l.id} value={l.id}>{placeName(l)}</option>)}
            </optgroup>
          ))}
        </select>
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
            <div className="stepper">
              <button type="button" aria-label={`פחות ${s.item_name}`} disabled={a.busy || !(Number(qty[s.id]) > 0)} onClick={() => step(s.id, -1)}>−</button>
              <input type="number" inputMode="decimal" min="0" max={left[s.id]} step="any" placeholder="0" aria-label={`כמה ${s.item_name}`}
                value={qty[s.id] ?? ''} onChange={(e) => put(s.id, e.target.value)} />
              <button type="button" aria-label={`עוד ${s.item_name}`} disabled={a.busy || (Number(qty[s.id]) || 0) >= left[s.id]} onClick={() => step(s.id, 1)}>+</button>
            </div>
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
