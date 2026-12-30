import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtDate, fmtDateTime, fmtQty, packingStatusLabel, placeName } from '../lib/labels';
import { pathTo, withInner } from '../lib/places';
import type { Borrowed, Loan, PackingContainer, PackingItem, PackingList, PackingStatus } from '../lib/types';
import { ItemPicker } from '../components/ItemPicker';
import { PlaceSelect } from '../components/PlaceSelect';
import { Badge, Empty, ErrorBox, Field, Modal, useAction } from '../components/ui';

export function PackingListsPage() {
  const { can } = useSession();
  const nav = useNavigate();
  const lists = useLoad(() => api.packingLists(), [], 'packing-lists');
  const [creating, setCreating] = useState<null | { from?: PackingList; template: boolean }>(null);
  const templates = (lists.data ?? []).filter((l) => l.is_template);
  const events = (lists.data ?? []).filter((l) => !l.is_template && l.kind !== 'return');
  const returns = (lists.data ?? []).filter((l) => l.kind === 'return' && l.status !== 'unpacked');
  return (
    <div className="page">
      <div className="page-head">
        <h1>צ׳קליסטים</h1>
        {can('inventory.pack') && (
          <div className="actions">
            <button className="primary" data-tour="new-list" onClick={() => setCreating({ template: false })}>+ צ׳קליסט</button>
            <button onClick={() => setCreating({ template: true })}>+ תבנית</button>
          </div>
        )}
      </div>
      <ErrorBox error={lists.error} />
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
      {returns.length > 0 && (
        <>
          <h2>החזרות פתוחות</h2>
          <div className="cards">
            {returns.map((l) => (
              <Link key={l.id} to={`/packing/${l.id}`} className="loc-card">
                <div><strong>{l.name}</strong><div className="muted">{l.checked_count}/{l.item_count} הוחזרו</div></div>
              </Link>
            ))}
          </div>
        </>
      )}
      <h2>תבניות</h2>
      <p className="muted">מה שתמיד לוקחים, מוגדר מראש (גם לפני העונה). כל צ׳קליסט יכול להתחיל מעותק.</p>
      <div className="cards">
        {templates.map((l) => (
          <div key={l.id} className="loc-card">
            <div>
              <Link to={`/packing/${l.id}`}><strong>{l.name}</strong></Link>
              <div className="muted">{l.item_count} פריטים</div>
              {can('inventory.pack') && <button onClick={() => setCreating({ from: l, template: false })}>צ׳קליסט חדש מהתבנית</button>}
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
    <Modal title={template ? 'תבנית חדשה' : from ? `צ׳קליסט מתוך "${from.name}"` : 'צ׳קליסט חדש'} onClose={onClose}>
      <Field label="שם"><input value={name} onChange={(e) => setName(e.target.value)} placeholder={template ? 'ציוד קבוע לתחרות' : 'מחוזי 1, יום גיוסים…'} /></Field>
      {!template && (
        <div className="grid2">
          <Field label="מתי יוצאים"><input type="date" value={event} onChange={(e) => setEvent(e.target.value)} /></Field>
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
  packing_out: { to: 'packed_out', label: 'הכל ארוז לקראת היציאה' },
  packed_out: { to: 'packing_home', label: 'איפוס הצ׳קליסט לאריזה הביתה', back: { to: 'packing_out', label: 'פתיחה מחדש' } },
  packing_home: { to: 'packed_home', label: 'הכל ארוז לקראת חזרה לסדנה' },
  packed_home: { to: 'unpacking', label: 'פריקה בסדנה עם צ׳קליסט', back: { to: 'packing_home', label: 'פתיחה מחדש' } },
  unpacking: { to: 'unpacked', label: 'הכל פרוק בסדנה' },
};

/** What a line still waits for: not lent, and not left behind. */
const toPack = (i: PackingItem) => i.quantity - i.lent - i.missing;
const isOpen = (i: PackingItem) => !i.checked && toPack(i) > 0;

/** Something is not ticked: the person sees what, and may go on anyway. */
type Warning = { title: string; items: PackingItem[]; boxes?: PackingContainer[]; notes: string[]; ok: string; go: () => Promise<unknown> };

/** Teams are usually written as just their number. */
const teamName = (t: string) => (/^\d+$/.test(t.trim()) ? `קבוצה ${t.trim()}` : t);
const toTeam = (t: string) => (teamName(t).startsWith('קבוצ') ? `ל${teamName(t)}` : `ל-${t}`);

export function PackingPage() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const { can, locations, reloadLookups } = useSession();
  const list = useLoad(() => api.packingList(id), [id]);
  const savedItems = useLoad(() => api.packingItems(id), [id]);
  const savedContainers = useLoad(() => api.packingContainers(id), [id]);
  const loans = useLoad(() => api.loans(id), [id]);
  const borrowed = useLoad(() => api.borrowed(id), [id]);
  const [source, setSource] = useState<number | ''>('');
  const [adding, setAdding] = useState<'container' | 'item' | 'loan' | 'borrow' | PackingItem | null>(null);
  const [lending, setLending] = useState<PackingItem | null>(null);
  const [warning, setWarning] = useState<Warning | null>(null);
  const a = useAction();
  const reload = () => { list.reload(); savedItems.reload(); savedContainers.reload(); loans.reload(); borrowed.reload(); };

  // A tick shows at once and is saved behind it, one after the other, so ticking a whole box
  // doesn't wait for the server between lines (issue 119). The page reloads after the last one.
  const [ticks, setTicks] = useState<Map<string, boolean>>(new Map());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const waiting = useRef(0);
  const tick = (key: string, v: boolean, save: () => Promise<unknown>) => {
    a.setError(null);
    setTicks((t) => new Map(t).set(key, v));
    waiting.current++;
    queue.current = queue.current.then(async () => {
      try { await save(); }
      catch (e) {
        setTicks((t) => { const n = new Map(t); n.delete(key); return n; });
        a.setError((e as Error).message);
      } finally { if (--waiting.current === 0) reload(); }
    });
  };
  useEffect(() => { if (waiting.current === 0) setTicks((t) => (t.size ? new Map() : t)); }, [savedItems.data, savedContainers.data]);
  const packingOut = list.data?.status === 'packing_out';
  const items = {
    ...savedItems,
    data: useMemo(() => savedItems.data?.map((i) => {
      const v = ticks.get(`i${i.id}`);
      return v === undefined || v === i.checked ? i : { ...i, checked: v, missing: v && packingOut ? 0 : i.missing };
    }), [savedItems.data, ticks, packingOut]),
  };
  const containers = {
    ...savedContainers,
    data: useMemo(() => savedContainers.data?.map((c) => ({ ...c, checked: ticks.get(`c${c.location_id}`) ?? c.checked })), [savedContainers.data, ticks]),
  };
  const justTicked = (items.data ?? []).filter((i) => i.checked).length - (savedItems.data ?? []).filter((i) => i.checked).length;

  const pl = list.data;
  const locked = pl ? ['packed_out', 'packed_home', 'unpacked'].includes(pl.status) : true;
  const groups = useMemo(() => {
    const wanted = source === '' ? null : withInner(locations, source);   // a cabinet with all its areas
    const all = (items.data ?? []).filter((i) => !wanted || (i.source_location_id != null && wanted.has(i.source_location_id)));
    const byC = new Map<number | null, PackingItem[]>();
    for (const i of all) byC.set(i.container_location_id, [...(byC.get(i.container_location_id) ?? []), i]);
    for (const v of byC.values()) v.sort((x, y) => (x.cell ?? '').localeCompare(y.cell ?? '', 'he', { numeric: true }));
    return byC;
  }, [items.data, source, locations]);

  if (list.error) return <ErrorBox error={list.error} />;
  if (!pl) return <div className="pad muted">טוען…</div>;
  const step = next[pl.status];
  const unpacking = pl.status === 'unpacking';   // here a tick sends the part home
  const isReturn = pl.kind === 'return';
  const manage = can(isReturn ? 'inventory.move' : 'inventory.pack');
  const editable = can('inventory.pack') && !locked && !unpacking;
  const isEvent = !pl.is_template && !isReturn;
  const canLend = isEvent && can('inventory.pack') && !unpacking && pl.status !== 'unpacked';
  const openLoans = (loans.data ?? []).filter((l) => !l.returned_at);
  const toGiveBack = (borrowed.data ?? []).filter((b) => !b.returned_at);
  const returnLoan = can('inventory.move') ? (l: Loan) => a.run(async () => { await api.returnLoan(l.id); await reloadLookups(); }, reload) : undefined;
  const giveBack = can('inventory.move') ? (b: Borrowed) => a.run(() => api.returnBorrowed(b.id), reload) : undefined;
  // A part we also took from another team is marked once, under its first visible line.
  const firstLine = new Map<number, number>();
  for (const rows of groups.values()) for (const i of rows) if (!firstLine.has(i.item_id)) firstLine.set(i.item_id, i.id);
  const pending = [
    openLoans.length > 0 && `השאלות שלא חזרו אלינו: ${openLoans.length}`,
    toGiveBack.length > 0 && `דברים להחזיר לקבוצות אחרות: ${toGiveBack.length}`,
  ].filter(Boolean).join(' · ');
  const leaving = isEvent && (pl.status === 'packing_home' || pl.status === 'packed_home') && pending;
  // What happens to the parts that are not ticked, in the round we are in.
  const fate = pl.status === 'packing_out' ? 'הפריטים יסומנו "לא לוקחים", ובמערכת יישארו במקום שלהם.'
    : pl.status === 'packing_home' ? 'במערכת הפריטים יישארו רשומים בארגז.'
    : isReturn ? 'במערכת הפריטים יישארו רשומים איפה שהם עכשיו.'
    : 'במערכת הפריטים יירשמו כאילו חזרו למקום הקבוע שלהם.';
  const usedUp = 'אם משהו נגמר או אבד, מעדכנים את הכמות בדף החלק.';
  const checkItem = (i: PackingItem, v: boolean) => tick(`i${i.id}`, v, async () => {
    try { await api.setPackingCheck(i.id, v); }
    catch (e) {
      const short = e instanceof ApiError && /^short:([\d.]+)$/.exec(e.detail ?? '');
      if (!short) throw e;
      setTicks((t) => { const n = new Map(t); n.delete(`i${i.id}`); return n; });
      const missing = Number(short[1]);
      const have = i.quantity - i.lent - missing;
      setWarning({
        title: 'אין מספיק במקום המקור', items: [],
        notes: [have > 0 ? `${i.item_name}: יש רק ${fmtQty(have)} מתוך ${fmtQty(have + missing)}.` : `${i.item_name}: לא נשאר מה לקחת.`],
        ok: have > 0 ? 'לארוז את מה שיש' : 'להמשיך בלי הפריט', go: () => api.setPackingCheck(i.id, true, true),
      });
    }
  });
  const checkBox = (c: PackingContainer, v: boolean) => {
    const open = (items.data ?? []).filter((i) => i.container_location_id === c.location_id && isOpen(i));
    if (!v || open.length === 0) { tick(`c${c.location_id}`, v, () => api.setContainerCheck(id, c.location_id, v)); return; }
    setWarning({
      title: `לסמן את "${c.name}" בכל זאת?`, items: open,
      // in the later rounds only the box is ticked; its parts can still be ticked after it
      notes: pl.status === 'packing_out' ? [fate, usedUp] : ['הארגז יסומן, והפריטים האלה יישארו לא מסומנים.'],
      ok: 'לסמן בכל זאת', go: async () => { await queue.current; await api.setContainerCheck(id, c.location_id, true, true); },
    });
  };
  const finish = () => {
    if (!step) return;
    const closes = pl.status === 'packing_out' || pl.status === 'packing_home' || unpacking;
    const open = closes ? (items.data ?? []).filter(isOpen) : [];
    const boxes = closes && !isReturn ? (containers.data ?? []).filter((c) => !c.checked) : [];
    if (open.length === 0 && boxes.length === 0) {
      if (window.confirm((leaving ? leaving + '\n' : '') + (isReturn ? 'לסיים את ההחזרה' : step.label) + '?')) void a.run(async () => { await queue.current; await api.setPackingStatus(id, step.to); }, reload);
      return;
    }
    setWarning({
      title: 'עוד לא הכל מסומן', items: open, boxes,
      notes: [...(open.length > 0 ? [fate, usedUp] : []), ...(leaving ? [leaving] : [])],
      ok: 'להמשיך בכל זאת', go: async () => { await queue.current; await api.setPackingStatus(id, step.to, true); },
    });
  };
  const used = new Set((items.data ?? []).map((i) => i.source_location_id).filter((s) => s != null));
  const around = new Set([...used].flatMap((s) => pathTo(locations, s).map((l) => l.id)));
  const sources = locations.filter((l) => around.has(l.id));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{pl.name} {pl.is_template && <Badge>תבנית</Badge>}</h1>
          {!pl.is_template && (
            <div className="chips">
              <Badge color={locked ? '#2e7d32' : undefined}>{isReturn ? (locked ? 'ההחזרה הסתיימה' : 'מחזירים למקום') : packingStatusLabel[pl.status]}</Badge>
              {pl.status_changed_at && <span className="muted">{fmtDateTime(pl.status_changed_at)}</span>}
              <span className="muted">{pl.checked_count + justTicked}/{pl.item_count} מסומנים</span>
            </div>
          )}
        </div>
        <div className="actions">
          {manage && !pl.is_template && step && (
            <>
              <button className="primary" data-tour="next-step" disabled={a.busy || !items.data || !containers.data} onClick={finish}>{isReturn ? 'סיום ההחזרה' : step.label}</button>
              {pl.status === 'packed_home' && (
                <button disabled={a.busy} onClick={() => window.confirm('להחזיר הכל למקום בבת אחת, בלי צ׳קליסט?') && a.run(() => api.setPackingStatus(id, 'unpacked'), reload)}>להחזיר הכל בבת אחת</button>
              )}
              {step.back && <button disabled={a.busy} onClick={() => a.run(() => api.setPackingStatus(id, step.back!.to), reload)}>{step.back.label}</button>}
            </>
          )}
          {editable && <button onClick={() => setAdding('container')}>+ ארגז</button>}
          {editable && <button onClick={() => setAdding('item')}>+ פריט</button>}
          {isReturn && unpacking && manage && (
            <button disabled={a.busy} onClick={() => window.confirm('לבטל את הצ׳קליסט? מה שכבר סומן נשאר במקומו.') && a.run(() => api.deletePackingList(id), () => nav('/packing'))}>ביטול הצ׳קליסט</button>
          )}
          {!isReturn && can('inventory.pack') && pl.item_count === 0 && (
            <button className="danger" onClick={() => window.confirm(`למחוק את "${pl.name}"?`) && a.run(() => api.deletePackingList(id), () => nav('/packing'))}>מחיקה</button>
          )}
        </div>
      </div>
      {pl.status === 'packing_out' && !pl.is_template && <p className="muted">סימון פריט מעביר אותו מהארון לארגז במערכת. ביטול הסימון מחזיר אותו.</p>}
      {pl.status === 'packed_home' && <p className="muted">בצ׳קליסט מסמנים כל חלק כשמחזירים אותו למקום. אפשר גם להחזיר הכל בבת אחת.</p>}
      {unpacking && <p className="muted">סימון פריט מחזיר אותו במערכת למקום הקבוע שלו. ביטול הסימון מבטל את ההחזרה.</p>}
      {leaving && <p className="leaving">לפני שעוזבים: {leaving}</p>}
      <ErrorBox error={a.error ?? items.error ?? loans.error ?? borrowed.error} />
      {used.size > 1 && (
        <div className="filters">
          <PlaceSelect label={unpacking || isReturn ? 'לאיזה ארון' : 'מאיזה ארון'} empty={unpacking || isReturn ? 'לכל הארונות' : 'מכל הארונות'}
            options={sources} value={source} onChange={setSource} />
        </div>
      )}
      {(containers.data ?? []).filter((c) => !isReturn || groups.has(c.location_id)).map((c) => (
        <section key={c.location_id} className="container">
          <h2>
            <label className="check">
              {!pl.is_template && !isReturn && (
                <input type="checkbox" checked={c.checked} disabled={locked || a.busy || !can('inventory.move')}
                  onChange={(e) => checkBox(c, e.target.checked)} />
              )}
              {isReturn ? placeName(c.location_id, c.name) : c.name}
            </label>
          </h2>
          <ItemRows rows={groups.get(c.location_id) ?? []} template={pl.is_template} locked={locked} busy={a.busy} editable={editable} home={unpacking || isReturn}
            loans={openLoans} borrowed={toGiveBack} firstLine={firstLine} onLend={canLend ? (i) => setLending(i) : undefined} onReturnLoan={returnLoan} onGiveBack={giveBack}
            packing={pl.status === 'packing_out'} onCheck={checkItem} onEdit={(i) => setAdding(i)} />
        </section>
      ))}
      {(groups.get(null) ?? []).length > 0 && (
        <section className="container">
          <h2>בלי ארגז</h2>
          <ItemRows rows={groups.get(null)!} template={pl.is_template} locked={locked} busy={a.busy} editable={editable} home={unpacking || isReturn}
            loans={openLoans} borrowed={toGiveBack} firstLine={firstLine} onLend={canLend ? (i) => setLending(i) : undefined} onReturnLoan={returnLoan} onGiveBack={giveBack}
            packing={pl.status === 'packing_out'} onCheck={checkItem} onEdit={(i) => setAdding(i)} />
        </section>
      )}
      {items.data && items.data.length === 0 && <Empty>הרשימה ריקה. מוסיפים ארגז ואז פריטים.</Empty>}

      {isEvent && (
        <>
          <h2 data-tour="loans">השאלות לקבוצות אחרות</h2>
          {canLend && <button onClick={() => setAdding('loan')}>+ השאלה</button>}
          <div className="table-scroll">
          <table className="parts">
            <tbody>
              {(loans.data ?? []).map((l) => (
                <tr key={l.id}>
                  <td>{l.item_name}</td><td>{fmtQty(l.quantity)}</td><td>{teamName(l.borrower)}</td>
                  <td>{l.returned_at ? <span className="muted">הוחזר {fmtDateTime(l.returned_at)}</span>
                    : returnLoan && <button disabled={a.busy} onClick={() => returnLoan(l)}>הוחזר</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <h2>לקחנו מקבוצות אחרות</h2>
          <p className="muted">לא נספר במלאי שלנו. נשאר ברשימה עד שמחזירים.</p>
          {can('inventory.pack') && pl.status !== 'unpacked' && <button onClick={() => setAdding('borrow')}>+ לקחנו</button>}
          <div className="table-scroll">
          <table className="parts">
            <tbody>
              {(borrowed.data ?? []).map((b) => (
                <tr key={b.id}>
                  <td>{b.item_name}{b.note && <div className="muted">{b.note}</div>}</td><td>{fmtQty(b.quantity)}</td><td>{teamName(b.lender)}</td>
                  <td>{b.returned_at ? <span className="muted">החזרנו {fmtDateTime(b.returned_at)}</span>
                    : giveBack && <button disabled={a.busy} onClick={() => giveBack(b)}>החזרנו</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}

      {warning && <WarningDialog {...warning} onClose={() => setWarning(null)} onDone={reload} />}
      {adding === 'container' && <ContainerDialog listId={id} onClose={() => setAdding(null)} onDone={reload} />}
      {(adding === 'item' || (adding && typeof adding === 'object')) && (
        <PackingItemDialog listId={id} value={typeof adding === 'object' ? adding : null} containers={containers.data ?? []} onClose={() => setAdding(null)} onDone={reload} />
      )}
      {adding === 'loan' && <LoanDialog listId={id} onClose={() => setAdding(null)} onDone={reload} />}
      {lending && <LoanDialog listId={id} line={lending} onClose={() => setLending(null)} onDone={reload} />}
      {adding === 'borrow' && <BorrowDialog listId={id} onClose={() => setAdding(null)} onDone={reload} />}
    </div>
  );
}

function WarningDialog({ title, items, boxes = [], notes, ok, go, onClose, onDone }: Warning & { onClose: () => void; onDone: () => void }) {
  const a = useAction();
  return (
    <Modal title={title} onClose={onClose}>
      {items.length > 0 && (
        <>
          <p>לא מסומנים ({items.length}):</p>
          <ul className="not-ticked">{items.map((i) => <li key={i.id}><bdi>{i.item_name}</bdi> <strong>× {fmtQty(toPack(i))}</strong></li>)}</ul>
        </>
      )}
      {boxes.length > 0 && <p>ארגזים שלא סומנו: {boxes.map((c) => c.name).join(', ')}</p>}
      {notes.map((n) => <p key={n}>{n}</p>)}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy} onClick={() => a.run(go, () => { onDone(); onClose(); })}>{ok}</button>
        <button disabled={a.busy} onClick={onClose}>ביטול</button>
      </div>
    </Modal>
  );
}

function ItemRows({ rows, template, packing, locked, busy, editable, home, loans, borrowed, firstLine, onCheck, onEdit, onLend, onReturnLoan, onGiveBack }: {
  rows: PackingItem[]; template: boolean; packing: boolean; locked: boolean; busy: boolean; editable: boolean; home: boolean;
  loans: Loan[]; borrowed: Borrowed[]; firstLine: Map<number, number>;
  onCheck: (i: PackingItem, v: boolean) => void; onEdit: (i: PackingItem) => void; onLend?: (i: PackingItem) => void;
  onReturnLoan?: (l: Loan) => void; onGiveBack?: (b: Borrowed) => void;
}) {
  const { can } = useSession();
  return (
    <ul className="checklist">
      {rows.map((i) => {
        // A line splits: what we have here, then a row per team that holds some of it.
        const left = toPack(i);
        const lentTo = loans.filter((l) => l.packing_item_id === i.id && l.item_id === i.item_id);
        const taken = firstLine.get(i.item_id) === i.id ? borrowed.filter((b) => b.item_id === i.item_id) : [];
        return (
          <Fragment key={i.id}>
            {left > 0 && (
              <li className={i.checked ? 'done' : ''}>
                <label className="check">
                  {!template && <input type="checkbox" checked={i.checked} disabled={locked || busy || !can('inventory.move')} onChange={(e) => onCheck(i, e.target.checked)} />}
                  {i.cell && <span className="cell">{i.cell}</span>}
                  <span>{i.item_name}</span> <strong>× {fmtQty(left)}</strong>
                  {i.source_location_id && <span className="muted">{home ? 'ל' : 'מ'}-{placeName(i.source_location_id)}</span>}
                  {i.missing > 0 && <span className="team-tag give-back">{fmtQty(i.missing)} לא נלקחו</span>}
                </label>
                {onLend && <button className="link" onClick={() => onLend(i)}>השאלה</button>}
                {editable && !i.checked && <button className="link" onClick={() => onEdit(i)}>עריכה</button>}
              </li>
            )}
            {left <= 0 && i.missing > 0 && (
              <li className="skipped">
                <label className="check">
                  {packing && <input type="checkbox" checked={false} disabled={busy || !can('inventory.move')} onChange={() => onCheck(i, true)} />}
                  {i.cell && <span className="cell">{i.cell}</span>}
                  <span>{i.item_name}</span> <strong>× {fmtQty(i.missing)}</strong>
                  <span className="team-tag give-back">{packing ? 'לא לוקחים' : 'לא נלקח'}</span>
                </label>
                {editable && packing && <button className="link" onClick={() => onEdit(i)}>עריכה</button>}
              </li>
            )}
            {lentTo.map((l) => (
              <li key={`l${l.id}`} className="with-team">
                <span className="check"><span>{i.item_name}</span> <strong>× {fmtQty(l.quantity)}</strong> <span className="team-tag">מושאל {toTeam(l.borrower)}</span></span>
                {onReturnLoan && <button className="link" disabled={busy} onClick={() => onReturnLoan(l)}>הוחזר</button>}
              </li>
            ))}
            {taken.map((b) => (
              <li key={`b${b.id}`} className="with-team">
                <span className="check"><span>{b.item_name}</span> <strong>× {fmtQty(b.quantity)}</strong> <span className="team-tag give-back">להחזיר {toTeam(b.lender)}</span></span>
                {onGiveBack && <button className="link" disabled={busy} onClick={() => onGiveBack(b)}>החזרנו</button>}
              </li>
            ))}
          </Fragment>
        );
      })}
    </ul>
  );
}

function ContainerDialog({ listId, onClose, onDone }: { listId: number; onClose: () => void; onDone: () => void }) {
  const { locations, reloadLookups } = useSession();
  const [existing, setExisting] = useState<number | ''>('');
  const [name, setName] = useState('');
  const a = useAction();
  const comp = locations.filter((l) => l.kind === 'competition');
  return (
    <Modal title="ארגז ליציאה" onClose={onClose}>
      {comp.length > 0 && (
        <Field label="ארגז קיים">
          <PlaceSelect label="ארגז קיים" empty="ארגז חדש…" options={comp} value={existing} onChange={setExisting} />
        </Field>
      )}
      {existing === '' && (
        <Field label="שם"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="טוט 1, טוט כלים…" /></Field>
      )}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || (existing === '' && !name.trim())}
          onClick={() => a.run(async () => { await api.addContainer(listId, existing === '' ? null : existing, name.trim() || null); await reloadLookups(); }, () => { onDone(); onClose(); })}>הוספה</button>
      </div>
    </Modal>
  );
}

function PackingItemDialog({ listId, value, containers, onClose, onDone }: {
  listId: number; value: PackingItem | null; containers: { location_id: number; code: string; name: string }[]; onClose: () => void; onDone: () => void;
}) {
  const items = useLoad(() => api.summary(), [], 'summary');
  const [item, setItem] = useState<number | ''>(value?.item_id ?? '');
  const [qty, setQty] = useState(value ? fmtQty(value.quantity) : '1');
  const [src, setSrc] = useState<number | ''>(value?.source_location_id ?? '');
  const [cont, setCont] = useState<number | ''>(value?.container_location_id ?? containers[0]?.location_id ?? '');
  const [cell, setCell] = useState(value?.cell ?? '');
  const stockAt = useLoad(() => (item ? api.stock({ item: Number(item) }) : Promise.resolve([])), [item]);
  const a = useAction();
  const srcOptions = [...new Map((stockAt.data ?? []).filter((s) => s.location_kind === 'storage').map((s) => [s.location_id, s])).values()];
  return (
    <Modal title={value ? 'עריכת פריט' : 'פריט לאריזה'} onClose={onClose}>
      <ItemPicker label="חלק" items={items.data} error={items.error} value={item} onChange={setItem} />
      <div className="grid2">
        <Field label="כמה"><input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="מאיפה לוקחים">
          <select value={src} onChange={(e) => setSrc(e.target.value ? Number(e.target.value) : '')}>
            <option value="">מכל ארון</option>
            {srcOptions.map((s) => <option key={s.location_id} value={s.location_id}>{placeName(s.location_id)} ({fmtQty(s.quantity)})</option>)}
          </select>
        </Field>
        <Field label="לאיזה ארגז">
          <select value={cont} onChange={(e) => setCont(e.target.value ? Number(e.target.value) : '')}>
            <option value="">בלי ארגז</option>
            {containers.map((c) => <option key={c.location_id} value={c.location_id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="תא (לא חובה)"><input value={cell} onChange={(e) => setCell(e.target.value)} /></Field>
      </div>
      {src !== '' && <p className="muted">ב-{placeName(src)}</p>}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !item || !(Number(qty) > 0)}
          onClick={() => a.run(() => api.savePackingItem({ id: value?.id, list_id: listId, item_id: Number(item), quantity: Number(qty), source_location_id: src === '' ? null : src, container_location_id: cont === '' ? null : cont, cell: cell || null }), () => { onDone(); onClose(); })}>שמירה</button>
        {value && <button className="danger" disabled={a.busy} onClick={() => a.run(() => api.deletePackingItem(value.id), () => { onDone(); onClose(); })}>הסרה</button>}
      </div>
    </Modal>
  );
}

function LoanDialog({ listId, line, onClose, onDone }: { listId: number; line?: PackingItem; onClose: () => void; onDone: () => void }) {
  const { reloadLookups } = useSession();
  const items = useLoad(() => api.summary(), [], 'summary');
  const [item, setItem] = useState<number | ''>(line?.item_id ?? '');
  const [qty, setQty] = useState('1');
  const [who, setWho] = useState('');
  const [note, setNote] = useState('');
  const [short, setShort] = useState<string | null>(null);   // the system has too few: a warning, not an error
  const a = useAction();
  const save = (force: boolean) => a.run(async () => {
    try {
      await (line ? api.lendLine(line.id, Number(qty), who, note || null, force) : api.lend(listId, Number(item), Number(qty), who, note || null, force));
    } catch (e) {
      if (!(e instanceof ApiError) || e.detail !== 'lend_short') throw e;
      setShort(e.message);
      return;
    }
    await reloadLookups();
    onDone(); onClose();
  });
  return (
    <Modal title="השאלה לקבוצה אחרת" onClose={onClose}>
      <p className="muted">היחידות יוצאות מהארגז (או מהארון) ומופיעות כמושאלות עד שלוחצים "הוחזר".</p>
      {line ? <p><strong>{line.item_name}</strong> <span className="muted">יש בשורה {fmtQty(toPack(line))}</span></p>
        : <ItemPicker label="חלק" items={items.data} error={items.error} value={item} onChange={(v) => { setItem(v); setShort(null); }} />}
      <div className="grid2">
        <Field label="כמה"><input type="number" min="0" step="any" value={qty} onChange={(e) => { setQty(e.target.value); setShort(null); }} /></Field>
        <Field label="לאיזו קבוצה"><input value={who} onChange={(e) => setWho(e.target.value)} placeholder="מספר קבוצה / שם" /></Field>
      </div>
      <Field label="הערה"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      {short && <p className="leaving">{short} אם החלק אצלכם ביד, אפשר להשאיל בכל זאת.</p>}
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !item || !who.trim() || !(Number(qty) > 0)} onClick={() => save(short !== null)}>{short ? 'להשאיל בכל זאת' : 'שמירה'}</button>
      </div>
    </Modal>
  );
}

function BorrowDialog({ listId, onClose, onDone }: { listId: number; onClose: () => void; onDone: () => void }) {
  const items = useLoad(() => api.summary(), [], 'summary');
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [who, setWho] = useState('');
  const [note, setNote] = useState('');
  const a = useAction();
  return (
    <Modal title="לקחנו מקבוצה אחרת" onClose={onClose}>
      <Field label="מה לקחנו">
        <input value={name} onChange={(e) => setName(e.target.value)} list="borrow-names" maxLength={80} placeholder="שם חלק מהמלאי, או כל דבר אחר" />
      </Field>
      <datalist id="borrow-names">{(items.data ?? []).map((i) => <option key={i.id} value={i.name} />)}</datalist>
      <div className="grid2">
        <Field label="כמה"><input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="מאיזו קבוצה"><input value={who} onChange={(e) => setWho(e.target.value)} maxLength={80} placeholder="מספר קבוצה / שם" /></Field>
      </div>
      <Field label="הערה"><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !name.trim() || !who.trim() || !(Number(qty) > 0)}
          onClick={() => a.run(() => api.borrow(listId, name, Number(qty), who, note || null), () => { onDone(); onClose(); })}>שמירה</button>
      </div>
    </Modal>
  );
}
