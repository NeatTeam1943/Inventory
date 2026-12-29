import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { actionLabel, countdown, fmtDate, fmtDateTime, fmtQty, isDue, kindLabel, placeName } from '../lib/labels';
import { photoOf } from '../lib/places';
import type { Stock } from '../lib/types';
import { ItemPhoto } from '../components/ItemPhoto';
import { LocationImage } from '../components/LocationImage';
import { useLocationImage } from '../lib/images';
import { StockDialogView, type StockDialog } from '../components/StockDialogs';
import { Badge, Empty, ErrorBox, Modal, useAction } from '../components/ui';

interface Update { name: string; about: string; dialog: StockDialog }

export function ItemPage() {
  const id = Number(useParams().id);
  const { itemTypes, teams, locations, can } = useSession();
  const item = useLoad(() => api.item(id), [id], `item:${id}`);
  const stock = useLoad(() => api.stock({ item: id }), [id], `item-stock:${id}`);
  const homes = useLoad(() => api.homes({ item: id }), [id], `item-homes:${id}`);
  const log = useLoad(() => api.movements({ item: id }), [id], `item-log:${id}`);
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  const [updating, setUpdating] = useState<Stock | null>(null);
  const [shownLoc, setShownLoc] = useState<number | null>(null);
  const act = useAction();
  const imgLocIdEarly = shownLoc ?? (homes.data?.find((h) => stock.data?.some((s) => s.location_id === h.location_id)) ?? homes.data?.[0])?.location_id ?? null;
  const view = photoOf(locations, imgLocIdEarly);
  const imgSrc = useLocationImage(view?.place.id, view?.place.has_image);
  const reloadAll = () => { item.reload(); stock.reload(); log.reload(); };

  const it = item.data;
  if (item.error) return <ErrorBox error={item.error} />;
  if (!it) return <div className="muted pad">טוען…</div>;
  const type = itemTypes.find((t) => t.id === it.item_type_id);
  const moveOnly = type?.quantity_mode === 'move_only';
  const mayAdjust = can('inventory.adjust') && (!moveOnly || it.can_edit);
  const total = (stock.data ?? []).reduce((a, s) => a + Number(s.quantity), 0);
  const imgLocId = imgLocIdEarly;
  const imgLoc = locations.find((l) => l.id === imgLocId);
  const imgHome = homes.data?.find((h) => h.location_id === imgLocId);
  const showOn = (s: Stock) => {
    setShownLoc(s.location_id);
    document.getElementById('item-image')?.scrollIntoView({ behavior: 'smooth' });
  };

  // What else can be done with the units of one row, in the words of what happened (issue 114).
  const allUpdates = (s: Stock): (Update | false)[] => [
    can('inventory.adjust') && { name: 'משהו נשבר או תוקן', about: 'משנים את המצב של היחידות, למשל לתקול', dialog: { kind: 'state', stock: s } },
    can('inventory.adjust') && { name: 'המספר לא נכון', about: 'סופרים וכותבים כמה באמת יש כאן', dialog: { kind: 'count', stock: s } },
    mayAdjust && { name: 'הגיעו עוד יחידות', about: 'מוסיפים לכמות שיש כאן', dialog: { kind: 'add', itemId: id, homes: homes.data ?? [], unitWeight: it.unit_weight_g, locationId: s.location_id, homeId: s.home_location_id, stateId: s.state_id } },
    mayAdjust && { name: 'נגמר, אבד או נזרק', about: 'מורידים יחידות מהמלאי', dialog: { kind: 'remove', stock: s } },
    can('inventory.adjust') && { name: s.notes ? 'עריכת ההערה' : 'הוספת הערה', about: 'משהו שכדאי לדעת על היחידות האלה', dialog: { kind: 'notes', stock: s } },
    can('inventory.move') && (homes.data?.length ?? 0) > 0 && { name: 'שינוי המקום הקבוע', about: 'לאן היחידות האלה חוזרות. לא מזיז אותן עכשיו', dialog: { kind: 'home', stock: s, homes: homes.data ?? [] } },
  ];
  const updatesOf = (s: Stock) => allUpdates(s).filter((u): u is Update => !!u);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{it.name} {!it.active && <span className="muted">(לא פעיל)</span>}</h1>
          <div className="chips">
            {type && <Badge>{type.name}{moveOnly ? ' · רק הזזה' : ''}</Badge>}
            {it.teams.length ? it.teams.map((t) => <Badge key={t}>{teams.find((x) => x.id === t)?.name ?? t}</Badge>) : <Badge>כללי</Badge>}
            <Badge>סה״כ {fmtQty(total)}</Badge>
            {it.active && it.next_count_due && <Badge color={isDue(it.next_count_due) ? '#c62828' : undefined}>{countdown(it.next_count_due)}</Badge>}
          </div>
        </div>
        <div className="actions">
          {mayAdjust && <button className="primary" data-tour="add" onClick={() => setDialog({ kind: 'add', itemId: id, homes: homes.data ?? [], unitWeight: it.unit_weight_g })}>+ הוספה</button>}
          {can('inventory.adjust') && stock.data && (it.next_count_due || stock.data.length > 1) && (
            <button onClick={() => setDialog({ kind: 'countAll', itemId: id, itemName: it.name, unitWeight: it.unit_weight_g, rows: stock.data! })}>ספירת החלק</button>
          )}
          {it.can_edit && <Link className="button" to={`/item/${id}/edit`}>עריכה</Link>}
        </div>
      </div>

      <ItemPhoto key={id} itemId={id} name={it.name} canEdit={it.can_edit} />
      {it.description && <p>{it.description}</p>}
      <dl className="facts">
        {it.sku && <><dt>מק״ט</dt><dd>{it.sku}</dd></>}
        {it.unit_price != null && <><dt>מחיר יחידה</dt><dd>₪{it.unit_price}</dd></>}
        {it.unit_weight_g != null && <><dt>משקל יחידה</dt><dd>{it.unit_weight_g} ג׳</dd></>}
        {it.purchase_url && <><dt>קנייה</dt><dd><a href={it.purchase_url} target="_blank" rel="noreferrer">קישור</a></dd></>}
        {it.cad_url && <><dt>CAD</dt><dd><a href={it.cad_url} target="_blank" rel="noreferrer">קישור</a></dd></>}
        {it.notes && <><dt>הערות</dt><dd>{it.notes}</dd></>}
      </dl>

      <h2>איפה זה</h2>
      <ErrorBox error={stock.error ?? act.error} />
      {stock.data && stock.data.length === 0 && <Empty>אין מלאי של החלק הזה.</Empty>}
      <div className="stock-list">
        {(stock.data ?? []).map((s) => (
          <div key={s.id} className={'stock-row' + (s.is_away ? ' away' : '') + (s.is_overdue ? ' overdue' : '')}>
            <div className="stock-main" onClick={() => showOn(s)}>
              <strong className="qty">{fmtQty(s.quantity)}</strong>
              <div>
                <div>
                  <Link to={`/location/${s.location_id}`} onClick={(e) => e.stopPropagation()}>{placeName(s.location_id, s.location_name)}</Link>
                  <span className="muted"> ({kindLabel[s.location_kind]})</span>
                  {' '}<Badge color={s.state_color}>{s.state_name}</Badge>
                </div>
                {s.is_away && (
                  <div className="muted">
                    שייך ל{placeName(s.home_location_id)} · לא בבית מאז {fmtDate(s.away_since)}
                    {s.expected_return_at && <> · חוזר עד {fmtDate(s.expected_return_at)}</>}
                    {s.away_reason && <> · סיבה: <bdi>{s.away_reason}</bdi></>}
                    {s.is_overdue && <strong className="bad"> · באיחור</strong>}
                  </div>
                )}
                {!s.home_location_id && <div className="muted">בלי בית קבוע</div>}
                {s.notes && <div className="note">{s.notes}</div>}
              </div>
            </div>
            <div className="row-actions">
              {can('inventory.move') && s.is_away && <button onClick={() => (Number(s.quantity) > 1 ? setDialog({ kind: 'return', stock: s }) : act.run(() => api.returnHome(s.id), reloadAll))} disabled={act.busy}>החזרה ל{placeName(s.home_location_id)}</button>}
              {can('inventory.move') && <button onClick={() => setDialog({ kind: 'move', stock: s })}>{s.is_away ? 'הזזה למקום אחר' : 'הזזה'}</button>}
              {updatesOf(s).length > 0 && <button data-tour="update" aria-haspopup="dialog" onClick={() => setUpdating(s)}>עדכון…</button>}
            </div>
          </div>
        ))}
      </div>

      <h2 id="item-image">{imgLoc ? <>{imgHome ? 'המקום הקבוע' : 'נמצא עכשיו ב'}{imgHome && ': '}<Link to={`/location/${imgLoc.id}`}>{placeName(imgLoc)}</Link></> : 'המקום הקבוע'}</h2>
      {(homes.data ?? []).length > 1 && (
        <div className="chips">
          {homes.data!.map((h) => (
            <button key={h.location_id} className={h.location_id === imgLocId ? 'chip on' : 'chip'} onClick={() => setShownLoc(h.location_id)}>{placeName(h.location_id, h.location_name)}</button>
          ))}
        </div>
      )}
      {imgLoc && (
        <p className="muted">
          {imgHome?.cell && <>תא: {imgHome.cell} · </>}
          {imgSrc && !view?.area && imgHome?.image_rect && <>הריבוע המסומן בתמונה הוא המקום של <bdi>{it.name}</bdi>. </>}
          <Link to={`/location/${imgLoc.id}`}>כל מה שיש ב{placeName(imgLoc)}</Link>
        </p>
      )}
      {imgLoc ? (
        <LocationImage src={imgSrc} alt={view?.place.name ?? imgLoc.name}
          marks={view?.area ? (view.area.image_rect ? [{ key: 'a', rect: view.area.image_rect, label: view.area.name, place: true, active: true }] : [])
            : imgHome?.image_rect ? [{ key: 'h', rect: imgHome.image_rect, label: it.name, active: true }] : []} />
      ) : <Empty>לחלק הזה עוד אין בית קבוע.{it.can_edit && <> <Link to={`/item/${id}/edit`}>הוספת בית</Link></>}</Empty>}

      <h2>יומן</h2>
      <ErrorBox error={log.error} />
      <div className="table-scroll">
      <table className="log">
        <thead><tr><th>מתי</th><th>מי</th><th>מה</th><th>כמה</th><th>מאיפה</th><th>לאן</th></tr></thead>
        <tbody>
          {(log.data ?? []).map((m) => (
            <tr key={m.id}>
              <td>{fmtDateTime(m.at)}</td>
              <td>{m.actor_name ?? ''}</td>
              <td>{actionLabel[m.action] ?? m.action}{m.action === 'state_change' && <> ({m.from_state} → {m.to_state})</>}{m.note && <div className="muted">{m.note}</div>}</td>
              <td>{fmtQty(m.quantity)}</td>
              <td>{m.from_location_id ? placeName(m.from_location_id, m.from_code ?? '') : ''}</td>
              <td>{m.to_location_id ? placeName(m.to_location_id, m.to_code ?? '') : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      {updating && (
        <Modal title="מה לעדכן?" onClose={() => setUpdating(null)}>
          <p className="muted">{it.name} · {placeName(updating.location_id, updating.location_name)} · {updating.state_name} ({fmtQty(updating.quantity)})</p>
          <ul className="guide-list">
            {updatesOf(updating).map((u) => (
              <li key={u.dialog.kind}>
                <button type="button" className="guide-row" onClick={() => { setUpdating(null); setDialog(u.dialog); }}>
                  <span className="guide-text"><strong>{u.name}</strong><span className="muted">{u.about}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {dialog && <StockDialogView dialog={dialog} onDone={reloadAll}
        // a count refused because the stock changed: show the new quantities
        onClose={() => { setDialog(null); if (dialog.kind === 'countAll') reloadAll(); }} />}
    </div>
  );
}
