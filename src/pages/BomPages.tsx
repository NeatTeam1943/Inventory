import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtQty, placeName } from '../lib/labels';
import type { Bom, BomLine } from '../lib/types';
import { Badge, Empty, ErrorBox, Field, Modal, useAction } from '../components/ui';

const money = (n: number | null) => (n == null ? '' : `₪${Number(n).toLocaleString('he-IL', { maximumFractionDigits: 0 })}`);

// BOM = the parts a robot or assembly needs.
export function BomListPage() {
  const { can, teams } = useSession();
  const boms = useLoad(() => api.boms(), []);
  const [editing, setEditing] = useState<Partial<Bom> | null>(null);
  return (
    <div className="page">
      <div className="page-head">
        <h1>BOM · רשימות חלקים</h1>
        {can('inventory.bom') && <button className="primary" onClick={() => setEditing({ active: true })}>+ BOM חדש</button>}
      </div>
      <p className="muted">מה רובוט או מכלול צריך, כמה כבר עליו, כמה פנוי במלאי, ומה חסר להזמין.</p>
      <ErrorBox error={boms.error} />
      {boms.data && boms.data.length === 0 && <Empty>עוד אין.</Empty>}
      <div className="cards">
        {(boms.data ?? []).map((b) => (
          <Link key={b.id} to={`/bom/${b.id}`} className="loc-card">
            <div>
              <strong>{b.name}</strong> {!b.active && <span className="muted">(לא פעיל)</span>}
              <div className="muted">
                {b.team_id && teams.find((t) => t.id === b.team_id)?.name}{b.location_id && <> · על {placeName(b.location_id, b.location_name ?? "")}</>}
              </div>
              <div>
                <Badge>{b.line_count} חלקים</Badge>{' '}
                {Number(b.short_count) > 0 ? <Badge color="#c62828">חסרים {b.short_count}{b.short_cost ? ` · ${money(b.short_cost)}` : ''}</Badge> : b.line_count > 0 && <Badge color="#2e7d32">יש הכל</Badge>}
              </div>
            </div>
          </Link>
        ))}
      </div>
      {editing && <BomEditor value={editing} onClose={() => setEditing(null)} onSaved={() => boms.reload()} />}
    </div>
  );
}

function BomEditor({ value, onClose, onSaved }: { value: Partial<Bom>; onClose: () => void; onSaved: (id: number) => void }) {
  const { teams, locations } = useSession();
  const [b, setB] = useState(value);
  const a = useAction();
  const nav = useNavigate();
  return (
    <Modal title={b.id ? 'עריכת BOM' : 'BOM חדש'} onClose={onClose}>
      <Field label="שם"><input value={b.name ?? ''} onChange={(e) => setB({ ...b, name: e.target.value })} placeholder="רובוט 2027, מכלול מעלית…" /></Field>
      <Field label="תיאור (לא חובה)"><input value={b.description ?? ''} onChange={(e) => setB({ ...b, description: e.target.value })} /></Field>
      <Field label="צוות">
        <select value={b.team_id ?? ''} onChange={(e) => setB({ ...b, team_id: e.target.value || null })}>
          <option value="">כללי</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </Field>
      <Field label="נבנה על (לא חובה)" hint="מקום זמני כמו רובוט. החלקים שכבר שם נספרים כ&quot;מותקן&quot;.">
        <select value={b.location_id ?? ''} onChange={(e) => setB({ ...b, location_id: e.target.value ? Number(e.target.value) : null })}>
          <option value="">—</option>
          {locations.filter((l) => l.active && l.kind !== 'storage').map((l) => <option key={l.id} value={l.id}>{placeName(l)}</option>)}
        </select>
      </Field>
      {b.id && <label className="check"><input type="checkbox" checked={b.active} onChange={(e) => setB({ ...b, active: e.target.checked })} /> פעיל</label>}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !b.name?.trim()}
          onClick={() => a.run(async () => { const id = await api.saveBom(b); onSaved(id); onClose(); if (!b.id) nav(`/bom/${id}`); })}>שמירה</button>
      </div>
    </Modal>
  );
}

export function BomPage() {
  const id = Number(useParams().id);
  const { can } = useSession();
  const nav = useNavigate();
  const bom = useLoad(() => api.bom(id), [id]);
  const lines = useLoad(() => api.bomLines(id), [id]);
  const a = useAction();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [onlyShort, setOnlyShort] = useState(false);
  const may = can('inventory.bom');
  const reload = () => { bom.reload(); lines.reload(); };
  const b = bom.data;
  if (bom.error) return <div className="pad"><ErrorBox error={bom.error} /></div>;
  if (!b) return <div className="pad muted">טוען…</div>;
  const shown = (lines.data ?? []).filter((l) => !onlyShort || Number(l.short) > 0);
  const copyShort = () => {
    const text = (lines.data ?? []).filter((l) => Number(l.short) > 0)
      .map((l) => [l.item_name, l.sku ?? '', fmtQty(l.short), l.purchase_url ?? ''].join('\t')).join('\n');
    navigator.clipboard?.writeText(text);
  };
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{b.name} {!b.active && <span className="muted">(לא פעיל)</span>}</h1>
          <div className="chips">
            {b.location_code && <Badge>נבנה על {placeName(b.location_id, b.location_name ?? '')}</Badge>}
            <Badge>{b.line_count} חלקים</Badge>
            {Number(b.short_count) > 0 && <Badge color="#c62828">חסרים {b.short_count}{b.short_cost ? ` · ${money(b.short_cost)}` : ''}</Badge>}
          </div>
          {b.description && <p>{b.description}</p>}
        </div>
        <div className="actions">
          {may && <button className="primary" onClick={() => setAdding(true)}>+ חלק</button>}
          {Number(b.short_count) > 0 && <button onClick={copyShort} title="שם, מק״ט, כמות, קישור. להדבקה בגיליון">העתקת רשימת קנייה</button>}
          {may && <button onClick={() => setEditing(true)}>עריכה</button>}
          {may && <button onClick={() => { const n = window.prompt('שם ל-BOM החדש', `${b.name} (עותק)`); if (n) a.run(async () => nav(`/bom/${await api.copyBom(id, n)}`)); }}>שכפול</button>}
          {may && <button className="danger" onClick={() => window.confirm('למחוק את ה-BOM?') && a.run(async () => { await api.deleteBom(id); nav('/bom'); })}>מחיקה</button>}
        </div>
      </div>
      <ErrorBox error={a.error ?? lines.error} />
      <label className="check"><input type="checkbox" checked={onlyShort} onChange={(e) => setOnlyShort(e.target.checked)} /> רק מה שחסר</label>
      {lines.data && lines.data.length === 0 && <Empty>אין עדיין חלקים ב-BOM.</Empty>}
      {shown.length > 0 && (
        <div className="table-scroll">
        <table className="parts plain compact">
          <thead>
            <tr><th>חלק</th><th>צריך</th>{b.location_id && <th>מותקן</th>}<th>פנוי במלאי</th><th>חסר</th><th className="hide-sm">מחיר חסר</th><th className="hide-sm">הערה</th>{may && <th />}</tr>
          </thead>
          <tbody>
            {shown.map((l) => <LineRow key={l.id} l={l} showInstalled={!!b.location_id} may={may} run={a.run} busy={a.busy} onDone={reload} />)}
          </tbody>
        </table>
        </div>
      )}
      {editing && <BomEditor value={b} onClose={() => setEditing(false)} onSaved={reload} />}
      {adding && <AddLine bom={id} existing={(lines.data ?? []).map((l) => l.item_id)} onClose={() => setAdding(false)} onDone={reload} />}
    </div>
  );
}

type Run = (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;

function LineRow({ l, showInstalled, may, run, busy, onDone }: { l: BomLine; showInstalled: boolean; may: boolean; run: Run; busy: boolean; onDone: () => void }) {
  const [qty, setQty] = useState(fmtQty(l.quantity));
  const short = Number(l.short);
  return (
    <tr>
      <td><Link to={`/item/${l.item_id}`}>{l.item_name}</Link>{l.sku && <div className="muted nowrap" dir="ltr">{l.sku}</div>}</td>
      <td data-label="צריך">{may ? <input type="number" className="tiny" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)}
        onBlur={() => Number(qty) !== Number(l.quantity) && run(() => api.setBomLine(l.bom_id, l.item_id, Number(qty), l.notes), onDone)} /> : fmtQty(l.quantity)}</td>
      {showInstalled && <td data-label="מותקן">{fmtQty(l.installed)}</td>}
      <td data-label="פנוי">{fmtQty(l.available)}</td>
      <td data-label="חסר">{short > 0 ? <span className="bad">{fmtQty(short)}</span> : <span className="ok">✓</span>}</td>
      <td className="hide-sm">{short > 0 && l.unit_price != null ? money(short * Number(l.unit_price)) : ''}{short > 0 && l.purchase_url && <> <a href={l.purchase_url} target="_blank" rel="noreferrer">קנייה</a></>}</td>
      <td className="hide-sm muted">{l.notes}</td>
      {may && <td className="row-actions"><button disabled={busy} onClick={() => run(() => api.setBomLine(l.bom_id, l.item_id, 0, null), onDone)}>הסרה</button></td>}
    </tr>
  );
}

function AddLine({ bom, existing, onClose, onDone }: { bom: number; existing: number[]; onClose: () => void; onDone: () => void }) {
  const items = useLoad(() => api.summary(), []);
  const a = useAction();
  const [q, setQ] = useState('');
  const [item, setItem] = useState<number | ''>('');
  const [qty, setQty] = useState('1');
  const [notes, setNotes] = useState('');
  const list = (items.data ?? []).filter((i) => i.active && !existing.includes(i.id) && (!q || i.name.includes(q)));
  return (
    <Modal title="הוספת חלק ל-BOM" onClose={onClose}>
      <Field label="חיפוש"><input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
      <Field label="חלק">
        <select value={item} onChange={(e) => setItem(e.target.value ? Number(e.target.value) : '')}>
          <option value="">בחירה…</option>
          {list.map((i) => <option key={i.id} value={i.id}>{i.name} (זמין {fmtQty(i.available)})</option>)}
        </select>
      </Field>
      <Field label="כמה צריך"><input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
      <Field label="הערה (לא חובה)"><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || item === '' || !(Number(qty) > 0)}
          onClick={() => a.run(() => api.setBomLine(bom, Number(item), Number(qty), notes || null), () => { onDone(); onClose(); })}>הוספה</button>
      </div>
    </Modal>
  );
}
