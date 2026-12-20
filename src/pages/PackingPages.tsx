import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtDate, fmtDateTime, fmtQty, packingStatusLabel } from '../lib/labels';
import type { PackingItem, PackingList, PackingStatus } from '../lib/types';
import { Badge, Empty, ErrorBox, Field, Modal, useAction } from '../components/ui';

export function PackingListsPage() {
  const { can } = useSession();
  const nav = useNavigate();
  const lists = useLoad(() => api.packingLists(), []);
  const [creating, setCreating] = useState<null | { from?: PackingList; template: boolean }>(null);
  const templates = (lists.data ?? []).filter((l) => l.is_template);
  const events = (lists.data ?? []).filter((l) => !l.is_template);
  return (
    <div className="page">
      <div className="page-head">
        <h1>תחרויות</h1>
        {can('inventory.pack') && (
          <div className="actions">
            <button className="primary" onClick={() => setCreating({ template: false })}>+ תחרות</button>
            <button onClick={() => setCreating({ template: true })}>+ תבנית</button>
          </div>
        )}
      </div>
      <ErrorBox error={lists.error} />
      <h2>תחרויות</h2>
      {lists.data && events.length === 0 && <Empty>עוד אין.</Empty>}
      <div className="cards">
        {events.map((l) => (
          <Link key={l.id} to={`/packing/${l.id}`} className="loc-card">
            <div>
              <strong>{l.name}</strong>
              <div className="muted">{fmtDate(l.event_date)}{l.return_date && <> – {fmtDate(l.return_date)}</>}</div>
              <div><Badge>{packingStatusLabel[l.status]}</Badge> <span className="muted">{l.checked_count}/{l.item_count}</span></div>
            </div>
          </Link>
        ))}
      </div>
      <h2>תבניות</h2>
      <p className="muted">מה שתמיד לוקחים, מוגדר מראש (גם לפני העונה). כל תחרות מתחילה מעותק.</p>
      <div className="cards">
        {templates.map((l) => (
          <div key={l.id} className="loc-card">
            <div>
              <Link to={`/packing/${l.id}`}><strong>{l.name}</strong></Link>
              <div className="muted">{l.item_count} פריטים</div>
              {can('inventory.pack') && <button onClick={() => setCreating({ from: l, template: false })}>תחרות חדשה מהתבנית</button>}
            </div>
          </div>
        ))}
      </div>
      {creating && <NewListDialog {...creating} onClose={() => setCreating(null)} onCreated={(id) => nav(`/packing/${id}`)} />}
    </div>
  );
}

function NewListDialog({ from, template, onClose, onCreated }: { from?: PackingList; template: boolean; onClose: () => void; onCreated: (id: number) => void }) {
  const [name, setName] = useState('');
  const [event, setEvent] = useState('');
  const [ret, setRet] = useState('');
  const a = useAction();
  return (
    <Modal title={template ? 'תבנית חדשה' : from ? `תחרות מתוך "${from.name}"` : 'תחרות חדשה'} onClose={onClose}>
      <Field label="שם"><input value={name} onChange={(e) => setName(e.target.value)} placeholder={template ? 'ציוד קבוע לתחרות' : 'מחוזי 1'} /></Field>
      {!template && (
        <div className="grid2">
          <Field label="תאריך התחרות"><input type="date" value={event} onChange={(e) => setEvent(e.target.value)} /></Field>
          <Field label="חוזרים לסדנה"><input type="date" value={ret} onChange={(e) => setRet(e.target.value)} /></Field>
        </div>
      )}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={!name || a.busy} onClick={() => a.run(async () => {
          const id = from ? await api.copyPackingList(from.id, name, event || null, ret || null)
                          : await api.savePackingList({ name, event_date: event || null, return_date: ret || null, is_template: template });
          onCreated(id);
        })}>יצירה</button>
      </div>
    </Modal>
  );
}

const next: Partial<Record<PackingStatus, { to: PackingStatus; label: string; back?: { to: PackingStatus; label: string } }>> = {
  packing_out: { to: 'packed_out', label: 'הכל ארוז לקראת התחרות' },
  packed_out: { to: 'packing_home', label: 'איפוס הצ׳קליסט לאריזה הביתה', back: { to: 'packing_out', label: 'פתיחה מחדש' } },
  packing_home: { to: 'packed_home', label: 'הכל ארוז לקראת חזרה לסדנה' },
  packed_home: { to: 'unpacked', label: 'הכל פרוק בסדנה (מחזיר הכל למקום)', back: { to: 'packing_home', label: 'פתיחה מחדש' } },
};

export function PackingPage() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const { can, locations } = useSession();
  const list = useLoad(() => api.packingList(id), [id]);
  const items = useLoad(() => api.packingItems(id), [id]);
  const containers = useLoad(() => api.packingContainers(id), [id]);
  const loans = useLoad(() => api.loans(id), [id]);
  const [source, setSource] = useState('');
  const [adding, setAdding] = useState<'container' | 'item' | 'loan' | PackingItem | null>(null);
  const a = useAction();
  const reload = () => { list.reload(); items.reload(); containers.reload(); loans.reload(); };

  const pl = list.data;
  const locked = pl ? ['packed_out', 'packed_home', 'unpacked'].includes(pl.status) : true;
  const groups = useMemo(() => {
    const all = (items.data ?? []).filter((i) => !source || String(i.source_location_id) === source);
    const byC = new Map<number | null, PackingItem[]>();
    for (const i of all) byC.set(i.container_location_id, [...(byC.get(i.container_location_id) ?? []), i]);
    for (const v of byC.values()) v.sort((x, y) => (x.cell ?? '').localeCompare(y.cell ?? '', 'he', { numeric: true }));
    return byC;
  }, [items.data, source]);

  if (list.error) return <ErrorBox error={list.error} />;
  if (!pl) return <div className="pad muted">טוען…</div>;
  const step = next[pl.status];
  const sources = [...new Set((items.data ?? []).map((i) => i.source_location_id).filter(Boolean))] as number[];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{pl.name} {pl.is_template && <Badge>תבנית</Badge>}</h1>
          {!pl.is_template && (
            <div className="chips">
              <Badge color={locked ? '#2e7d32' : undefined}>{packingStatusLabel[pl.status]}</Badge>
              {pl.status_changed_at && <span className="muted">{fmtDateTime(pl.status_changed_at)}</span>}
              <span className="muted">{pl.checked_count}/{pl.item_count} מסומנים</span>
            </div>
          )}
        </div>
        <div className="actions">
          {can('inventory.pack') && !pl.is_template && step && (
            <>
              <button className="primary" disabled={a.busy} onClick={() => window.confirm(step.label + '?') && a.run(() => api.setPackingStatus(id, step.to), reload)}>{step.label}</button>
              {step.back && <button disabled={a.busy} onClick={() => a.run(() => api.setPackingStatus(id, step.back!.to), reload)}>{step.back.label}</button>}
            </>
          )}
          {can('inventory.pack') && !locked && <button onClick={() => setAdding('container')}>+ ארגז</button>}
          {can('inventory.pack') && !locked && <button onClick={() => setAdding('item')}>+ פריט</button>}
          {can('inventory.pack') && pl.item_count === 0 && (
            <button className="danger" onClick={() => window.confirm(`למחוק את "${pl.name}"?`) && a.run(() => api.deletePackingList(id), () => nav('/packing'))}>מחיקה</button>
          )}
        </div>
      </div>
      {pl.status === 'packing_out' && !pl.is_template && <p className="muted">סימון פריט מעביר אותו מהארון לארגז במערכת. ביטול הסימון מחזיר אותו.</p>}
      {pl.status === 'packed_home' && <p className="muted">"הכל פרוק בסדנה" מחזיר כל מה שבארגזים לבית שלו.</p>}
      <ErrorBox error={a.error ?? items.error} />
      {sources.length > 1 && (
        <div className="filters">
          <select value={source} onChange={(e) => setSource(e.target.value)} aria-label="מאיזה ארון">
            <option value="">מכל הארונות</option>
            {sources.map((s) => <option key={s} value={s}>מ-{locations.find((l) => l.id === s)?.code}</option>)}
          </select>
        </div>
      )}
      {(containers.data ?? []).map((c) => (
        <section key={c.location_id} className="container">
          <h2>
            <label className="check">
              {!pl.is_template && (
                <input type="checkbox" checked={c.checked} disabled={locked || a.busy || !can('inventory.move')}
                  onChange={(e) => a.run(() => api.setContainerCheck(id, c.location_id, e.target.checked), reload)} />
              )}
              {c.name} <span className="muted">({c.code})</span>
            </label>
          </h2>
          <ItemRows rows={groups.get(c.location_id) ?? []} template={pl.is_template} locked={locked} busy={a.busy}
            onCheck={(i, v) => a.run(() => api.setPackingCheck(i.id, v), reload)} onEdit={(i) => setAdding(i)} />
        </section>
      ))}
      {(groups.get(null) ?? []).length > 0 && (
        <section className="container">
          <h2>בלי ארגז</h2>
          <ItemRows rows={groups.get(null)!} template={pl.is_template} locked={locked} busy={a.busy}
            onCheck={(i, v) => a.run(() => api.setPackingCheck(i.id, v), reload)} onEdit={(i) => setAdding(i)} />
        </section>
      )}
      {items.data && items.data.length === 0 && <Empty>הרשימה ריקה. מוסיפים ארגז ואז פריטים.</Empty>}

      {!pl.is_template && (
        <>
          <h2>השאלות לקבוצות אחרות</h2>
          {can('inventory.pack') && <button onClick={() => setAdding('loan')}>+ השאלה</button>}
          <div className="table-scroll">
          <table className="parts">
            <tbody>
              {(loans.data ?? []).map((l) => (
                <tr key={l.id}>
                  <td>{l.item_name}</td><td>{fmtQty(l.quantity)}</td><td>{l.borrower}</td>
                  <td>{l.returned_at ? <span className="muted">הוחזר {fmtDateTime(l.returned_at)}</span>
                    : can('inventory.move') && <button onClick={() => a.run(() => api.returnLoan(l.id), reload)}>הוחזר</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      {adding === 'container' && <ContainerDialog listId={id} onClose={() => setAdding(null)} onDone={reload} />}
      {(adding === 'item' || (adding && typeof adding === 'object')) && (
        <PackingItemDialog listId={id} value={typeof adding === 'object' ? adding : null} containers={containers.data ?? []} onClose={() => setAdding(null)} onDone={reload} />
      )}
      {adding === 'loan' && <LoanDialog listId={id} onClose={() => setAdding(null)} onDone={reload} />}
    </div>
  );
}

function ItemRows({ rows, template, locked, busy, onCheck, onEdit }: {
  rows: PackingItem[]; template: boolean; locked: boolean; busy: boolean;
  onCheck: (i: PackingItem, v: boolean) => void; onEdit: (i: PackingItem) => void;
}) {
  const { can } = useSession();
  return (
    <ul className="checklist">
      {rows.map((i) => (
        <li key={i.id} className={i.checked ? 'done' : ''}>
          <label className="check">
            {!template && <input type="checkbox" checked={i.checked} disabled={locked || busy || !can('inventory.move')} onChange={(e) => onCheck(i, e.target.checked)} />}
            {i.cell && <span className="cell">{i.cell}</span>}
            <span>{i.item_name}</span> <strong>× {fmtQty(i.quantity)}</strong>
            {i.source_code && <span className="muted">מ-{i.source_code}</span>}
          </label>
          {can('inventory.pack') && !locked && !i.checked && <button className="link" onClick={() => onEdit(i)}>עריכה</button>}
        </li>
      ))}
    </ul>
  );
}

function ContainerDialog({ listId, onClose, onDone }: { listId: number; onClose: () => void; onDone: () => void }) {
  const { locations, reloadLookups } = useSession();
  const [existing, setExisting] = useState<number | ''>('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const a = useAction();
  const comp = locations.filter((l) => l.kind === 'competition');
  return (
    <Modal title="ארגז לתחרות" onClose={onClose}>
      {comp.length > 0 && (
        <Field label="ארגז קיים">
          <select value={existing} onChange={(e) => setExisting(e.target.value ? Number(e.target.value) : '')}>
            <option value="">ארגז חדש…</option>
            {comp.map((l) => <option key={l.id} value={l.id}>{l.code} · {l.name}</option>)}
          </select>
        </Field>
      )}
      {existing === '' && (
        <div className="grid2">
          <Field label="קוד"><input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="TOTE1" /></Field>
          <Field label="שם"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="טוט כלים" /></Field>
        </div>
      )}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || (existing === '' && !code)}
          onClick={() => a.run(async () => { await api.addContainer(listId, existing === '' ? null : existing, code || null, name || null); await reloadLookups(); }, () => { onDone(); onClose(); })}>הוספה</button>
      </div>
    </Modal>
  );
}

function PackingItemDialog({ listId, value, containers, onClose, onDone }: {
  listId: number; value: PackingItem | null; containers: { location_id: number; code: string; name: string }[]; onClose: () => void; onDone: () => void;
}) {
  const { locations } = useSession();
  const items = useLoad(() => api.summary(), []);
  const [item, setItem] = useState<number | ''>(value?.item_id ?? '');
  const [qty, setQty] = useState(value ? fmtQty(value.quantity) : '1');
  const [src, setSrc] = useState<number | ''>(value?.source_location_id ?? '');
  const [cont, setCont] = useState<number | ''>(value?.container_location_id ?? containers[0]?.location_id ?? '');
  const [cell, setCell] = useState(value?.cell ?? '');
  const [q, setQ] = useState('');
  const stockAt = useLoad(() => (item ? api.stock({ item: Number(item) }) : Promise.resolve([])), [item]);
  const a = useAction();
  const srcOptions = [...new Map((stockAt.data ?? []).filter((s) => s.location_kind === 'storage').map((s) => [s.location_id, s])).values()];
  return (
    <Modal title={value ? 'עריכת פריט' : 'פריט לאריזה'} onClose={onClose}>
      <Field label="חלק">
        <input placeholder="חיפוש…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={item} onChange={(e) => setItem(e.target.value ? Number(e.target.value) : '')} size={5}>
          {(items.data ?? []).filter((i) => i.active && (!q || i.name.includes(q))).map((i) => <option key={i.id} value={i.id}>{i.name} (זמין {fmtQty(i.available)})</option>)}
        </select>
      </Field>
      <div className="grid2">
        <Field label="כמה"><input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="מאיפה לוקחים">
          <select value={src} onChange={(e) => setSrc(e.target.value ? Number(e.target.value) : '')}>
            <option value="">מכל ארון</option>
            {srcOptions.map((s) => <option key={s.location_id} value={s.location_id}>{s.location_code} ({fmtQty(s.quantity)})</option>)}
          </select>
        </Field>
        <Field label="לאיזה ארגז">
          <select value={cont} onChange={(e) => setCont(e.target.value ? Number(e.target.value) : '')}>
            <option value="">בלי ארגז</option>
            {containers.map((c) => <option key={c.location_id} value={c.location_id}>{c.name} ({c.code})</option>)}
          </select>
        </Field>
        <Field label="תא (לא חובה)"><input value={cell} onChange={(e) => setCell(e.target.value)} /></Field>
      </div>
      {src !== '' && <p className="muted">ב-{locations.find((l) => l.id === src)?.code}</p>}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !item || !(Number(qty) > 0)}
          onClick={() => a.run(() => api.savePackingItem({ id: value?.id, list_id: listId, item_id: Number(item), quantity: Number(qty), source_location_id: src === '' ? null : src, container_location_id: cont === '' ? null : cont, cell: cell || null }), () => { onDone(); onClose(); })}>שמירה</button>
        {value && <button className="danger" disabled={a.busy} onClick={() => a.run(() => api.deletePackingItem(value.id), () => { onDone(); onClose(); })}>הסרה</button>}
      </div>
    </Modal>
  );
}

function LoanDialog({ listId, onClose, onDone }: { listId: number; onClose: () => void; onDone: () => void }) {
  const items = useLoad(() => api.summary(), []);
  const [item, setItem] = useState<number | ''>('');
  const [qty, setQty] = useState('1');
  const [who, setWho] = useState('');
  const [note, setNote] = useState('');
  const a = useAction();
  return (
    <Modal title="השאלה לקבוצה אחרת" onClose={onClose}>
      <Field label="חלק">
        <select value={item} onChange={(e) => setItem(e.target.value ? Number(e.target.value) : '')}>
          <option value="">בחירה…</option>
          {(items.data ?? []).filter((i) => i.active).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </Field>
      <div className="grid2">
        <Field label="כמה"><input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="לאיזו קבוצה"><input value={who} onChange={(e) => setWho(e.target.value)} placeholder="מספר קבוצה / שם" /></Field>
      </div>
      <Field label="הערה"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !item || !who || !(Number(qty) > 0)}
          onClick={() => a.run(() => api.lend(listId, Number(item), Number(qty), who, note || null), () => { onDone(); onClose(); })}>שמירה</button>
      </div>
    </Modal>
  );
}
