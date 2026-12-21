import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtDate, fmtQty, kindLabel } from '../lib/labels';
import type { Kind, Location, Rect } from '../lib/types';
import { compressImage, LocationImage, RectPicker } from '../components/LocationImage';
import { rememberLocationImage, useLocationImage } from '../lib/images';
import { StockDialogView, type StockDialog } from '../components/StockDialogs';
import { Badge, Empty, ErrorBox, Field, Modal, useAction } from '../components/ui';

export function LocationsPage() {
  const { locations, can, teams } = useSession();
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Partial<Location> | null>(null);
  const mayCreate = can('inventory.edit_team') || can('inventory.edit_all');
  const list = locations.filter((l) => showInactive || l.active);
  return (
    <div className="page">
      <div className="page-head">
        <h1>מקומות</h1>
        <div className="actions">
          <label className="check"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> גם לא פעילים</label>
          <Link className="button" to="/labels">תוויות QR</Link>
          {mayCreate && <button className="primary" onClick={() => setEditing({ kind: 'storage', active: true })}>+ מקום חדש</button>}
        </div>
      </div>
      {(['storage', 'temporary', 'competition'] as Kind[]).map((k) => (
        <section key={k}>
          <h2>{kindLabel[k]}</h2>
          <div className="cards">
            {list.filter((l) => l.kind === k).map((l) => (
              <Link key={l.id} to={`/location/${l.id}`} className={'loc-card' + (l.active ? '' : ' inactive')}>
                {l.thumb ? <img src={l.thumb} alt="" loading="lazy" /> : <div className="noimg small">{l.code}</div>}
                <div>
                  <strong>{l.code}</strong> · {l.name}
                  <div className="muted">
                    {fmtQty(l.total_quantity)} יחידות
                    {l.team_id && <> · {teams.find((t) => t.id === l.team_id)?.name}</>}
                    {l.next_count_due && new Date(l.next_count_due) < new Date() && <span className="warn"> · צריך ספירה</span>}
                  </div>
                </div>
              </Link>
            ))}
            {list.filter((l) => l.kind === k).length === 0 && <Empty>אין.</Empty>}
          </div>
        </section>
      ))}
      {editing && <LocationEditor value={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function LocationEditor({ value, onClose, onSaved }: { value: Partial<Location>; onClose: () => void; onSaved?: (id: number) => void }) {
  const { teams, locations, me, can, reloadLookups } = useSession();
  const [l, setL] = useState<Partial<Location>>({ ...value, team_id: value.id ? value.team_id : (can('inventory.edit_all') ? null : me?.team ?? null) });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [rect, setRect] = useState<Rect | null>(value.image_rect ?? null);
  const a = useAction();
  const set = <K extends keyof Location>(k: K, v: Location[K] | null) => setL((p) => ({ ...p, [k]: v }));
  const current = useLocationImage(l.id, l.has_image);
  const parent = locations.find((x) => x.id === l.parent_id);
  const parentImage = useLocationImage(parent?.id, parent?.has_image);
  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const u = URL.createObjectURL(photo); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  const changeParent = (id: number | null) => { set('parent_id', id); setRect(id === value.parent_id ? value.image_rect ?? null : null); };
  const save = async () => {
    const id = await api.saveLocation(l);
    if (photo) {
      const [data, thumb] = await Promise.all([compressImage(photo), compressImage(photo, 160, 50_000)]);
      await api.setLocationImage(id, data, thumb);
      rememberLocationImage(id, data);
    }
    const before = l.parent_id === value.parent_id ? value.image_rect ?? null : null;
    if (JSON.stringify(rect) !== JSON.stringify(before) && (rect === null || l.parent_id)) await api.setLocationRect(id, rect);
    await reloadLookups();
    onSaved?.(id);
    onClose();
  };
  const shown = preview ?? current;
  return (
    <Modal title={l.id ? 'עריכת מקום' : 'מקום חדש'} onClose={onClose}>
      <div className="grid2">
        <Field label="קוד *" hint="קצר, למשל C2 או C2-S3"><input dir="ltr" value={l.code ?? ''} onChange={(e) => set('code', e.target.value)} /></Field>
        <Field label="שם *"><input value={l.name ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
      </div>
      <Field label="תיאור / הערה"><input value={l.description ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
      <div className="grid2">
        <Field label="סוג">
          <select value={l.kind} onChange={(e) => set('kind', e.target.value as Kind)}>
            {(['storage', 'temporary', 'competition'] as Kind[]).map((k) => <option key={k} value={k}>{kindLabel[k]}</option>)}
          </select>
        </Field>
        <Field label="צוות אחראי">
          <select value={l.team_id ?? ''} onChange={(e) => set('team_id', e.target.value || null)}>
            {can('inventory.edit_all') && <option value="">כללי</option>}
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="בתוך (לא חובה)">
          <select value={l.parent_id ?? ''} onChange={(e) => changeParent(e.target.value ? Number(e.target.value) : null)}>
            <option value="">—</option>
            {locations.filter((x) => x.id !== l.id && x.active).map((x) => <option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}
          </select>
        </Field>
        <Field label="ספירה כל (ימים)"><input type="number" min="1" value={l.count_interval_days ?? ''} onChange={(e) => set('count_interval_days', e.target.value ? Number(e.target.value) : null)} /></Field>
      </div>
      <Field label="תמונה של המקום">
        <div className="photo-field">
          {shown ? <img src={shown} alt="" /> : <div className="noimg small">אין</div>}
          <label className="button">{shown ? 'החלפת תמונה' : 'צילום / בחירת תמונה'}
            <input type="file" accept="image/*" hidden onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          </label>
        </div>
      </Field>
      {parent && (
        <Field label={`איפה זה בתוך ${parent.code} · ${parent.name}`}>
          {parentImage
            ? <RectPicker src={parentImage} value={rect} onChange={setRect} hint="גוררים על התמונה כדי לסמן איפה המקום הזה נמצא." />
            : <small className="muted">ל{parent.code} אין עדיין תמונה. אחרי שמוסיפים לו תמונה אפשר לסמן עליה איפה נמצא המקום הזה.</small>}
        </Field>
      )}
      <label className="check"><input type="checkbox" checked={l.active ?? true} onChange={(e) => set('active', e.target.checked)} /> פעיל (מופיע ברשימות)</label>
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !l.code || !l.name} onClick={() => a.run(save)}>{a.busy ? 'שומר…' : 'שמירה'}</button>
      </div>
    </Modal>
  );
}

export function LocationPage() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const { locations, can, reloadLookups } = useSession();
  const loc = locations.find((l) => l.id === id);
  const here = useLoad(() => api.stock({ location: id }), [id]);
  const belongs = useLoad(() => api.stock({ home: id, away: true }), [id]);
  const homes = useLoad(() => api.homes({ location: id }), [id]);
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [marking, setMarking] = useState(false);
  const [addingInner, setAddingInner] = useState(false);
  const a = useAction();
  const image = useLocationImage(loc?.id, loc?.has_image);
  const reload = () => { here.reload(); belongs.reload(); reloadLookups(); };
  const inner = locations.filter((c) => c.parent_id === id && c.active);

  if (!loc) return <div className="pad muted">טוען…</div>;
  const awayHere = (here.data ?? []).filter((s) => s.is_away).length;
  const names = new Map((here.data ?? []).concat(belongs.data ?? []).map((s) => [s.item_id, s.item_name]));

  const uploadImage = async (f: File | undefined) => {
    if (!f) return;
    await a.run(async () => {
      const [data, thumb] = await Promise.all([compressImage(f), compressImage(f, 160, 50_000)]);
      await api.setLocationImage(id, data, thumb);
      rememberLocationImage(id, data);
      await reloadLookups();
    });
  };
  const shownStock = picked ? (here.data ?? []).filter((s) => s.item_id === picked) : here.data ?? [];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>{loc.code} · {loc.name} {!loc.active && <span className="muted">(לא פעיל)</span>}</h1>
          <div className="chips">
            <Badge>{kindLabel[loc.kind]}</Badge>
            {loc.next_count_due && <Badge color={new Date(loc.next_count_due) < new Date() ? '#c62828' : undefined}>ספירה הבאה {fmtDate(loc.next_count_due)}</Badge>}
            {loc.last_counted_at && <Badge>נספר {fmtDate(loc.last_counted_at)}</Badge>}
          </div>
          {loc.description && <p>{loc.description}</p>}
        </div>
        <div className="actions">
          {can('inventory.move') && awayHere > 0 && (
            <button className="primary" disabled={a.busy} onClick={() => window.confirm('להחזיר כל מה שכאן לבית שלו?') && a.run(() => api.returnLocationHome(id), reload)}>
              להחזיר הכל למקום ({awayHere})
            </button>
          )}
          {can('inventory.adjust') && <button onClick={() => setDialog({ kind: 'add', itemId: null, homes: [], locationId: id })}>+ הכנסת חלק לכאן</button>}
          {can('inventory.move') && (here.data ?? []).length > 0 && <button onClick={() => setDialog({ kind: 'moveAll', locationId: id, locationName: loc.name })}>להעביר הכל ל…</button>}
          {can('inventory.adjust') && <button disabled={a.busy} onClick={() => a.run(() => api.markCounted(id), reload)}>סיימנו לספור</button>}
          <Link className="button" to={`/labels?ids=${id}`}>תווית QR</Link>
          {loc.can_edit && <button onClick={() => setEditing(true)}>עריכה</button>}
          {loc.can_edit && (
            <label className="button">תמונה<input type="file" accept="image/*" hidden onChange={(e) => uploadImage(e.target.files?.[0])} /></label>
          )}
          {can('inventory.manage') && (
            <button className="danger" onClick={() => window.confirm('למחוק את המקום?') && a.run(async () => { await api.deleteLocation(id); await reloadLookups(); nav('/locations'); })}>מחיקה</button>
          )}
        </div>
      </div>
      <ErrorBox error={a.error ?? here.error} />
      <div className="split">
        <section className="list-pane">
          <h2>מה יש כאן {picked && <button className="link" onClick={() => setPicked(null)}>(הכל)</button>}</h2>
          {here.data && here.data.length === 0 && <Empty>ריק.</Empty>}
          <div className="table-scroll">
          <table className="parts">
            <thead><tr><th>חלק</th><th>כמות</th><th>מצב</th><th className="hide-sm">שייך ל</th><th></th></tr></thead>
            <tbody>
              {shownStock.map((s) => (
                <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                  <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link>{s.notes && <div className="muted">{s.notes}</div>}</td>
                  <td>{fmtQty(s.quantity)}</td>
                  <td><Badge color={s.state_color}>{s.state_name}</Badge></td>
                  <td className="hide-sm">{s.is_away ? s.home_code : s.home_location_id ? 'כאן' : '—'}</td>
                  <td className="row-actions">
                    {can('inventory.move') && <button onClick={() => setDialog({ kind: 'move', stock: s })}>הזזה</button>}
                    {can('inventory.adjust') && <button onClick={() => setDialog({ kind: 'count', stock: s })}>ספירה</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {(belongs.data ?? []).length > 0 && (
            <>
              <h2>שייך לכאן אבל לא כאן</h2>
              <div className="table-scroll">
              <table className="parts">
                <thead><tr><th>חלק</th><th>כמות</th><th>איפה</th><th>חוזר עד</th><th></th></tr></thead>
                <tbody>
                  {belongs.data!.map((s) => (
                    <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                      <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link></td>
                      <td>{fmtQty(s.quantity)}</td>
                      <td><Link to={`/location/${s.location_id}`}>{s.location_code}</Link></td>
                      <td>{fmtDate(s.expected_return_at)}</td>
                      <td>{can('inventory.move') && <button onClick={() => a.run(() => api.returnHome(s.id), reload)}>החזרה</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}
        </section>
        <section className="image-pane">
          <LocationImage src={image} alt={loc.name}
            marks={[
              ...inner.filter((c) => c.image_rect).map((c) => ({
                key: 'loc-' + c.id, rect: c.image_rect!, label: `${c.code} · ${c.name}`, place: true,
                dim: picked != null, onClick: () => nav(`/location/${c.id}`),
              })),
              ...(homes.data ?? []).filter((h) => h.image_rect).map((h) => ({
                key: String(h.item_id), rect: h.image_rect!, label: names.get(h.item_id) ?? h.cell ?? '',
                active: picked === h.item_id, dim: picked != null && picked !== h.item_id,
                onClick: () => setPicked(picked === h.item_id ? null : h.item_id),
              })),
            ]} />
          {loc.can_edit && (
            <div className="actions">
              {image && <button onClick={() => setMarking(true)}>סימון מקומות על התמונה</button>}
              <button onClick={() => setAddingInner(true)}>+ מקום בתוך {loc.code}</button>
            </div>
          )}
          {inner.length > 0 && (
            <div className="inner-places">
              <h3>מקומות בתוך {loc.code}</h3>
              <div className="chips">
                {inner.map((c) => (
                  <Link key={c.id} to={`/location/${c.id}`} className="chip-link">
                    {c.code} · {c.name}{!c.image_rect && image && loc.can_edit && <span className="muted"> (לא מסומן)</span>}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
      {dialog && <StockDialogView dialog={dialog} onClose={() => setDialog(null)} onDone={reload} />}
      {editing && <LocationEditor value={loc} onClose={() => setEditing(false)} />}
      {addingInner && (
        <LocationEditor value={{ kind: loc.kind, active: true, parent_id: id, team_id: loc.team_id, code: loc.code + '-' }}
          onClose={() => setAddingInner(false)} />
      )}
      {marking && image && <MarkInnerDialog image={image} parent={loc} inner={inner} onClose={() => setMarking(false)} />}
    </div>
  );
}

// Mark, on a place's photo, where each place inside it is (issue 15).
function MarkInnerDialog({ image, parent, inner, onClose }: { image: string; parent: Location; inner: Location[]; onClose: () => void }) {
  const { reloadLookups } = useSession();
  const [rects, setRects] = useState<Record<number, Rect | null>>(() => Object.fromEntries(inner.map((c) => [c.id, c.image_rect])));
  const [pick, setPick] = useState<number | null>(inner.find((c) => !c.image_rect)?.id ?? inner[0]?.id ?? null);
  const [adding, setAdding] = useState(false);
  const a = useAction();
  const changed = inner.filter((c) => JSON.stringify(rects[c.id] ?? null) !== JSON.stringify(c.image_rect ?? null));
  const save = () => a.run(async () => {
    for (const c of changed) await api.setLocationRect(c.id, rects[c.id] ?? null);
    await reloadLookups();
    onClose();
  });
  return (
    <Modal title={`סימון מקומות על התמונה של ${parent.code}`} onClose={onClose}>
      {inner.length === 0 ? (
        <p className="muted">עדיין אין מקומות בתוך {parent.code}. מוסיפים אחד, ואז מסמנים אותו כאן.</p>
      ) : (
        <>
          <p className="muted">בוחרים מקום, ואז גוררים על התמונה ריבוע סביב איפה שהוא נמצא.</p>
          <div className="chips">
            {inner.map((c) => (
              <button key={c.id} className={'chip' + (pick === c.id ? ' on' : '')} onClick={() => setPick(c.id)}>
                {rects[c.id] ? '✓ ' : ''}{c.code} · {c.name}
              </button>
            ))}
          </div>
          {pick != null && (
            <RectPicker key={pick} src={image} value={rects[pick] ?? null} onChange={(r) => setRects((x) => ({ ...x, [pick]: r }))}
              hint={`גוררים כדי לסמן את ${inner.find((c) => c.id === pick)?.code}.`}
              others={inner.filter((c) => c.id !== pick && rects[c.id]).map((c) => {
                const r = rects[c.id]!;
                return <div key={c.id} className="mark place dim still" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}><span>{c.code}</span></div>;
              })} />
          )}
        </>
      )}
      <ErrorBox error={a.error} />
      <div className="actions">
        {inner.length > 0 && <button className="primary" disabled={a.busy || changed.length === 0} onClick={save}>{a.busy ? 'שומר…' : 'שמירה'}</button>}
        <button onClick={() => setAdding(true)}>+ מקום חדש בתוך {parent.code}</button>
      </div>
      {adding && (
        <LocationEditor value={{ kind: parent.kind, active: true, parent_id: parent.id, team_id: parent.team_id, code: parent.code + '-' }}
          onClose={() => setAdding(false)} />
      )}
    </Modal>
  );
}

export function AwayPage() {
  const { can } = useSession();
  const away = useLoad(() => api.stock({ away: true }), []);
  const a = useAction();
  const rows = [...(away.data ?? [])].sort((x, y) => Number(y.is_overdue) - Number(x.is_overdue) || (x.away_since ?? '').localeCompare(y.away_since ?? ''));
  return (
    <div className="page">
      <h1>מחוץ למקום</h1>
      <p className="muted">כל מה שלא נמצא בבית שלו: על רובוט, בתחרות או בכל מקום זמני. באיחור למעלה.</p>
      <ErrorBox error={away.error ?? a.error} />
      {away.data && rows.length === 0 && <Empty>הכל במקום.</Empty>}
      <div className="table-scroll">
      <table className="parts">
        <thead><tr><th>חלק</th><th>כמות</th><th>איפה</th><th>שייך ל</th><th className="hide-sm">מאז</th><th>חוזר עד</th><th></th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
              <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link>{s.away_reason && <div className="muted">{s.away_reason}</div>}</td>
              <td>{fmtQty(s.quantity)}</td>
              <td><Link to={`/location/${s.location_id}`}>{s.location_code}</Link></td>
              <td>{s.home_code}</td>
              <td className="hide-sm">{fmtDate(s.away_since)}</td>
              <td>{fmtDate(s.expected_return_at)}</td>
              <td>{can('inventory.move') && <button disabled={a.busy} onClick={() => a.run(() => api.returnHome(s.id), away.reload)}>החזרה</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
