import { placeName } from '../lib/labels';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import type { Item, ItemHome, Rect } from '../lib/types';
import { RectPicker } from '../components/LocationImage';
import { ErrorBox, Field, useAction } from '../components/ui';
import { useLocationImage } from '../lib/images';

const blank: Partial<Item> = { name: '', teams: [], active: true };

export function ItemEditPage() {
  const params = useParams();
  const id = params.id ? Number(params.id) : null;
  const nav = useNavigate();
  const { itemTypes, teams, locations, me, can } = useSession();
  const [it, setIt] = useState<Partial<Item>>(blank);
  const save = useAction();
  const homes = useLoad<ItemHome[]>(() => (id ? api.homes({ item: id }) : Promise.resolve([])), [id]);

  const [savedDays, setSavedDays] = useState<number | null>(null);

  useEffect(() => {
    if (id) api.item(id).then((x) => { if (x) { setIt(x); setSavedDays(x.count_interval_days); } });
    else setIt({ ...blank, item_type_id: itemTypes[0]?.id, teams: !can('inventory.edit_all') && me?.team ? [me.team] : [] });
    // only when the part changes: a background refresh must not overwrite what is being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const set = <K extends keyof Item>(k: K, v: Item[K] | null) => setIt((p) => ({ ...p, [k]: v }));
  const num = (v: string) => (v === '' ? null : Number(v));
  const toggleTeam = (t: string) => set('teams', (it.teams ?? []).includes(t) ? it.teams!.filter((x) => x !== t) : [...(it.teams ?? []), t]);

  return (
    <div className="page narrow">
      <h1>{id ? 'עריכת חלק' : 'חלק חדש'}</h1>
      <Field label="שם *"><input value={it.name ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
      <Field label="תיאור"><textarea rows={2} value={it.description ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
      <Field label="סוג חלק *">
        <select value={it.item_type_id ?? ''} onChange={(e) => set('item_type_id', Number(e.target.value))}>
          {itemTypes.filter((t) => t.active || t.id === it.item_type_id).map((t) => (
            <option key={t.id} value={t.id}>{t.name}{t.quantity_mode === 'move_only' ? ' (רק הזזה)' : ''}</option>
          ))}
        </select>
      </Field>
      <Field label="תחום אחריות" hint="בלי סימון = כללי">
        <div className="chips">
          {teams.map((t) => (
            <button type="button" key={t.id} className={(it.teams ?? []).includes(t.id) ? 'chip on' : 'chip'} onClick={() => toggleTeam(t.id)}>{t.name}</button>
          ))}
        </div>
      </Field>
      <div className="grid2">
        <Field label="משקל יחידה (גרם)"><input type="number" step="any" value={it.unit_weight_g ?? ''} onChange={(e) => set('unit_weight_g', num(e.target.value))} /></Field>
        <Field label="מק״ט"><input value={it.sku ?? ''} onChange={(e) => set('sku', e.target.value)} /></Field>
        <Field label="מחיר יחידה (₪)"><input type="number" step="0.01" value={it.unit_price ?? ''} onChange={(e) => set('unit_price', num(e.target.value))} /></Field>
        <Field label="קישור לקנייה"><input type="url" dir="ltr" value={it.purchase_url ?? ''} onChange={(e) => set('purchase_url', e.target.value)} /></Field>
        <Field label="קישור ל-CAD"><input type="url" dir="ltr" value={it.cad_url ?? ''} onChange={(e) => set('cad_url', e.target.value)} /></Field>
        <Field label="ספירה כל (ימים)" hint="ריק = בלי תזכורת"><input type="number" min="1" max="730" step="1" value={it.count_interval_days ?? ''} onChange={(e) => set('count_interval_days', num(e.target.value))} /></Field>
      </div>
      <Field label="הערות"><textarea rows={2} value={it.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></Field>
      <label className="check"><input type="checkbox" checked={it.active ?? true} onChange={(e) => set('active', e.target.checked)} /> פעיל</label>
      <ErrorBox error={save.error} />
      <div className="actions">
        <button className="primary" disabled={save.busy || !it.name || !it.item_type_id}
          onClick={() => save.run(async () => {
            const days = it.count_interval_days ?? null;
            // checked before saving: a new part must not be created twice because of a second try
            if (days !== null && !(Number.isInteger(days) && days >= 1 && days <= 730)) throw new Error('ספירה כל 1 עד 730 ימים, במספר שלם');
            const newId = await api.saveItem(it);
            if (days !== savedDays) { await api.setItemCountInterval(id ?? newId, days); setSavedDays(days); }
            nav(id ? `/item/${id}` : `/item/${newId}/edit`, { replace: true });
          })}>
          שמירה
        </button>
        {id && <button onClick={() => nav(`/item/${id}`)}>לדף החלק</button>}
        {id && can('inventory.manage') && (
          <button className="danger" disabled={save.busy}
            onClick={() => window.confirm('למחוק את החלק? אפשר רק כשאין לו מלאי.') && save.run(() => api.deleteItem(id), () => nav('/'))}>מחיקה</button>
        )}
      </div>

      {id && (
        <>
          <h2>איפה הוא גר (בית)</h2>
          <p className="muted">מקום האחסון הקבוע. אפשר כמה. הסימון על התמונה נעשה במחשב.</p>
          {(homes.data ?? []).map((h) => <HomeEditor key={h.location_id} itemId={id} home={h} onChange={homes.reload} />)}
          <AddHome itemId={id} existing={(homes.data ?? []).map((h) => h.location_id)}
            locations={locations.filter((l) => l.kind === 'storage' && l.active)} onAdded={homes.reload} />
        </>
      )}
    </div>
  );
}

function HomeEditor({ itemId, home, onChange }: { itemId: number; home: ItemHome; onChange: () => void }) {
  const { locations } = useSession();
  const loc = locations.find((l) => l.id === home.location_id);
  const img = useLocationImage(loc?.id, loc?.has_image);
  const [rect, setRect] = useState<Rect | null>(home.image_rect);
  const [cell, setCell] = useState(home.cell ?? '');
  const a = useAction();
  return (
    <div className="card">
      <h3>{placeName(home.location_id, home.location_name)}</h3>
      {img ? <RectPicker src={img} value={rect} onChange={setRect} /> : <p className="muted">{loc?.has_image ? 'טוען תמונה…' : 'למקום אין תמונה עדיין.'}</p>}
      <Field label="תא / מדף"><input value={cell} onChange={(e) => setCell(e.target.value)} /></Field>
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy} onClick={() => a.run(() => api.setHome(itemId, home.location_id, rect, cell || null, home.notes), onChange)}>שמירת הבית</button>
        <button className="danger" disabled={a.busy} onClick={() => a.run(() => api.removeHome(itemId, home.location_id), onChange)}>הסרה</button>
      </div>
    </div>
  );
}

function AddHome({ itemId, existing, locations, onAdded }: { itemId: number; existing: number[]; locations: { id: number; code: string; name: string }[]; onAdded: () => void }) {
  const [loc, setLoc] = useState<number | ''>('');
  const a = useAction();
  const options = locations.filter((l) => !existing.includes(l.id));
  if (!options.length) return null;
  return (
    <div className="inline">
      <select value={loc} onChange={(e) => setLoc(e.target.value ? Number(e.target.value) : '')}>
        <option value="">הוספת בית…</option>
        {options.map((l) => <option key={l.id} value={l.id}>{placeName(l.id, l.name)}</option>)}
      </select>
      <button disabled={!loc || a.busy} onClick={() => a.run(() => api.setHome(itemId, Number(loc), null, null, null), () => { setLoc(''); onAdded(); })}>הוספה</button>
      <ErrorBox error={a.error} />
    </div>
  );
}
