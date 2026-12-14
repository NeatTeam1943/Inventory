import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import type { ItemType, State } from '../lib/types';
import { ErrorBox, useAction } from '../components/ui';

// States and item types. People and permissions are managed in NeatSystem.
export function AdminPage() {
  const { states, itemTypes, reloadLookups, can } = useSession();
  const a = useAction();
  if (!can('inventory.manage')) return <div className="pad">אין הרשאה לדף הזה.</div>;
  return (
    <div className="page narrow">
      <h1>ניהול</h1>
      <p className="muted">משתמשים, צוותים והרשאות מנוהלים ב-NeatSystem (טבלת ההרשאות, קבוצת "מלאי").</p>
      <ErrorBox error={a.error} />
      <h2>מצבים</h2>
      <table className="parts">
        <thead><tr><th>שם</th><th>נחשב תקין</th><th>ברירת מחדל</th><th>צבע</th><th>פעיל</th><th>סדר</th><th></th></tr></thead>
        <tbody>
          {states.map((s) => <StateRow key={s.id} value={s} onSave={(v) => a.run(() => api.saveState(v), reloadLookups)} busy={a.busy} />)}
          <StateRow value={{ name: '', counts_as_usable: false, is_default: false, color: '#9e9e9e', active: true, sort: states.length + 1 }}
            onSave={(v) => a.run(() => api.saveState(v), reloadLookups)} busy={a.busy} isNew />
        </tbody>
      </table>
      <h2>סוגי חלקים</h2>
      <p className="muted">"רק הזזה": חברי צוות לא משנים כמות ידנית, רק מזיזים. הוספה והורדה רק למי שעורך את החלק.</p>
      <table className="parts">
        <thead><tr><th>שם</th><th>כמות</th><th>פעיל</th><th>סדר</th><th></th></tr></thead>
        <tbody>
          {itemTypes.map((t) => <TypeRow key={t.id} value={t} onSave={(v) => a.run(() => api.saveItemType(v), reloadLookups)} busy={a.busy} />)}
          <TypeRow value={{ name: '', quantity_mode: 'free_edit', active: true, sort: itemTypes.length + 1 }}
            onSave={(v) => a.run(() => api.saveItemType(v), reloadLookups)} busy={a.busy} isNew />
        </tbody>
      </table>
    </div>
  );
}

function StateRow({ value, onSave, busy, isNew }: { value: Partial<State>; onSave: (v: Partial<State>) => void; busy: boolean; isNew?: boolean }) {
  const [v, setV] = useState(value);
  const set = <K extends keyof State>(k: K, x: State[K]) => setV((p) => ({ ...p, [k]: x }));
  return (
    <tr>
      <td><input value={v.name ?? ''} placeholder={isNew ? 'מצב חדש…' : ''} onChange={(e) => set('name', e.target.value)} /></td>
      <td><input type="checkbox" checked={v.counts_as_usable} onChange={(e) => set('counts_as_usable', e.target.checked)} /></td>
      <td><input type="radio" checked={v.is_default} onChange={(e) => set('is_default', e.target.checked)} /></td>
      <td><input type="color" value={v.color} onChange={(e) => set('color', e.target.value)} /></td>
      <td><input type="checkbox" checked={v.active} onChange={(e) => set('active', e.target.checked)} /></td>
      <td><input type="number" className="tiny" value={v.sort} onChange={(e) => set('sort', Number(e.target.value))} /></td>
      <td><button disabled={busy || !v.name} onClick={() => { onSave(v); if (isNew) setV(value); }}>{isNew ? 'הוספה' : 'שמירה'}</button></td>
    </tr>
  );
}

function TypeRow({ value, onSave, busy, isNew }: { value: Partial<ItemType>; onSave: (v: Partial<ItemType>) => void; busy: boolean; isNew?: boolean }) {
  const [v, setV] = useState(value);
  const set = <K extends keyof ItemType>(k: K, x: ItemType[K]) => setV((p) => ({ ...p, [k]: x }));
  return (
    <tr>
      <td><input value={v.name ?? ''} placeholder={isNew ? 'סוג חדש…' : ''} onChange={(e) => set('name', e.target.value)} /></td>
      <td>
        <select value={v.quantity_mode} onChange={(e) => set('quantity_mode', e.target.value as ItemType['quantity_mode'])}>
          <option value="free_edit">עריכה חופשית</option>
          <option value="move_only">רק הזזה</option>
        </select>
      </td>
      <td><input type="checkbox" checked={v.active} onChange={(e) => set('active', e.target.checked)} /></td>
      <td><input type="number" className="tiny" value={v.sort} onChange={(e) => set('sort', Number(e.target.value))} /></td>
      <td><button disabled={busy || !v.name} onClick={() => { onSave(v); if (isNew) setV(value); }}>{isNew ? 'הוספה' : 'שמירה'}</button></td>
    </tr>
  );
}
