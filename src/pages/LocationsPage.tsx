import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtDate, fmtQty, kindLabel } from '../lib/labels';
import type { Kind, Location, Rect } from '../lib/types';
import { AreaEditor, compressImage, LocationImage, RectPicker, type Area } from '../components/LocationImage';
import { rememberLocationImage, useLocationImage } from '../lib/images';
import { StockDialogView, type StockDialog } from '../components/StockDialogs';
import { Badge, Empty, ErrorBox, Field, Modal, useAction } from '../components/ui';

// every place inside this one, at any depth
export function descendants(all: Location[], id: number): number[] {
  const out: number[] = [];
  const walk = (p: number) => all.filter((l) => l.parent_id === p).forEach((c) => { if (!out.includes(c.id)) { out.push(c.id); walk(c.id); } });
  walk(id);
  return out;
}

export function LocationsPage() {
  const { locations, can, teams } = useSession();
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Partial<Location> | null>(null);
  const mayCreate = can('inventory.edit_team') || can('inventory.edit_all');
  const list = locations.filter((l) => showInactive || l.active);
  // places inside another place are shown on their parent's card, not as cards of their own
  const shownIds = new Set(list.map((l) => l.id));
  const top = list.filter((l) => !l.parent_id || !shownIds.has(l.parent_id));
  const insideOf = (id: number) => list.filter((c) => c.parent_id === id);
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
            {top.filter((l) => l.kind === k).map((l) => (
              <Link key={l.id} to={`/location/${l.id}`} className={'loc-card' + (l.active ? '' : ' inactive')}>
                {l.thumb ? <img src={l.thumb} alt="" loading="lazy" /> : <div className="noimg small">{l.code}</div>}
                <div>
                  <strong>{l.code}</strong> · {l.name}
                  <div className="muted">
                    {fmtQty(Number(l.total_quantity) + descendants(locations, l.id).reduce((t, c) => t + Number(locations.find((x) => x.id === c)?.total_quantity ?? 0), 0))} יחידות
                    {l.team_id && <> · {teams.find((t) => t.id === l.team_id)?.name}</>}
                    {l.next_count_due && new Date(l.next_count_due) < new Date() && <span className="warn"> · צריך ספירה</span>}
                  </div>
                  {insideOf(l.id).length > 0 && (
                    <div className="muted small-inner">בפנים: {insideOf(l.id).map((c) => c.code).join(', ')}</div>
                  )}
                </div>
              </Link>
            ))}
            {top.filter((l) => l.kind === k).length === 0 && <Empty>אין.</Empty>}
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
  const children = value.id ? locations.filter((c) => c.parent_id === value.id && c.active) : [];
  const [areas, setAreas] = useState<Area[]>(() => children.map((c) => ({ key: 'loc-' + c.id, id: c.id, code: c.code, name: c.name, rect: c.image_rect })));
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
    if (areas.some((ar) => !ar.code.trim() || !ar.name.trim())) throw new Error('לכל אזור מסומן צריך קוד ושם');
    const id = await api.saveLocation(l);
    if (photo) {
      const [data, thumb] = await Promise.all([compressImage(photo), compressImage(photo, 160, 50_000)]);
      await api.setLocationImage(id, data, thumb);
      rememberLocationImage(id, data);
    }
    // the areas marked on this photo = places inside this one
    for (const ar of areas) {
      const was = children.find((c) => c.id === ar.id);
      let cid = ar.id;
      if (!was || was.code !== ar.code.trim() || was.name !== ar.name.trim()) {
        cid = await api.saveLocation(was ? { ...was, code: ar.code.trim(), name: ar.name.trim() }
          : { code: ar.code.trim(), name: ar.name.trim(), kind: l.kind, team_id: l.team_id ?? null, parent_id: id, active: true });
      }
      if (JSON.stringify(ar.rect ?? null) !== JSON.stringify(was?.image_rect ?? null)) await api.setLocationRect(cid!, ar.rect);
    }
    const before = l.parent_id === value.parent_id ? value.image_rect ?? null : null;
    if (JSON.stringify(rect) !== JSON.stringify(before) && (rect === null || l.parent_id)) await api.setLocationRect(id, rect);
    await reloadLookups();
    onSaved?.(id);
    onClose();
  };
  const shown = preview ?? current;
  // new areas follow the place's code until their own code is edited (C9 → C9-1, C9-2…)
  useEffect(() => {
    setAreas((as) => as.map((ar, i) => (ar.auto ? { ...ar, code: `${(l.code ?? '').trim()}-${i + 1}` } : ar)));
  }, [l.code]);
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
      {shown && (
        <Field label="אזורים בתוך המקום (מדפים, מגירות…)">
          <AreaEditor src={shown} areas={areas} onChange={setAreas}
            newArea={(n) => ({ code: `${(l.code ?? '').trim()}-${n}`, name: `אזור ${n}`, auto: true })} />
        </Field>
      )}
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
  // a place and everything inside it (its areas) are one page (issue 25)
  const ids = [id, ...descendants(locations, id)];
  const key = ids.join(',');
  const here = useLoad(() => api.stock({ location: ids }), [key]);
  const belongsAll = useLoad(() => api.stock({ home: ids, away: true }), [key]);
  const homes = useLoad(() => api.homes({ location: ids }), [key]);
  const [area, setArea] = useState<number | null>(null);
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [marking, setMarking] = useState(false);
  const [addingInner, setAddingInner] = useState(false);
  const a = useAction();
  const image = useLocationImage(loc?.id, loc?.has_image);
  const reload = () => { here.reload(); belongsAll.reload(); reloadLookups(); };
  const inner = locations.filter((c) => c.parent_id === id && c.active);
  const idSet = new Set(ids);
  const belongs = { ...belongsAll, data: belongsAll.data?.filter((s) => !idSet.has(s.location_id)) };
  const areaOf = (lid: number) => (lid === id ? null : locations.find((l) => l.id === lid) ?? null);
  const parentLoc = loc?.parent_id ? locations.find((l) => l.id === loc.parent_id) : undefined;

  if (!loc) return <div className="pad muted">טוען…</div>;
  const awayHere = (here.data ?? []).filter((s) => s.is_away).length;
  const awayIn = [...new Set((here.data ?? []).filter((s) => s.is_away).map((s) => s.location_id))];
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
  const shownStock = (here.data ?? []).filter((s) => (!picked || s.item_id === picked) && (!area || s.location_id === area || descendants(locations, area).includes(s.location_id)));
  const areaLoc = area ? locations.find((l) => l.id === area) : undefined;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          {parentLoc && <div className="crumb"><Link to={`/location/${parentLoc.id}`}>{parentLoc.code} · {parentLoc.name}</Link> ›</div>}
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
            <button className="primary" disabled={a.busy} onClick={() => window.confirm('להחזיר כל מה שכאן לבית שלו?') && a.run(async () => { for (const l of awayIn) await api.returnLocationHome(l); }, reload)}>
              להחזיר הכל למקום ({awayHere})
            </button>
          )}
          {can('inventory.adjust') && <button onClick={() => setDialog({ kind: 'add', itemId: null, homes: [], locationId: area ?? id })}>+ הכנסת חלק לכאן</button>}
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
          <h2>מה יש כאן{areaLoc && <> · {areaLoc.name}</>} {(picked || area) && <button className="link" onClick={() => { setPicked(null); setArea(null); }}>(הכל)</button>}</h2>
          {inner.length > 0 && (
            <div className="chips">
              {inner.map((c) => (
                <button key={c.id} className={'chip' + (area === c.id ? ' on' : '')} onClick={() => setArea(area === c.id ? null : c.id)}>{c.name}</button>
              ))}
            </div>
          )}
          {here.data && shownStock.length === 0 && <Empty>{area ? 'ריק באזור הזה.' : 'ריק.'}</Empty>}
          {shownStock.length > 0 && (
          <div className="table-scroll">
          <table className="parts">
            <thead><tr><th>חלק</th><th>כמות</th>{inner.length > 0 && !area && <th>איפה בפנים</th>}<th>מצב</th><th className="hide-sm">שייך ל</th><th></th></tr></thead>
            <tbody>
              {shownStock.map((s) => (
                <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                  <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link>{s.notes && <div className="muted">{s.notes}</div>}</td>
                  <td>{fmtQty(s.quantity)}</td>
                  {inner.length > 0 && !area && <td>{areaOf(s.location_id) ? <button className="link" onClick={() => setArea(s.location_id)}>{areaOf(s.location_id)!.name}</button> : '—'}</td>}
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
          )}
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
                key: 'loc-' + c.id, rect: c.image_rect!, label: c.name, place: true,
                active: area === c.id, dim: (area != null && area !== c.id) || picked != null,
                onClick: () => setArea(area === c.id ? null : c.id),
              })),
              ...(homes.data ?? []).filter((h) => h.image_rect && h.location_id === id).map((h) => ({
                key: String(h.item_id), rect: h.image_rect!, label: names.get(h.item_id) ?? h.cell ?? '',
                active: picked === h.item_id, dim: picked != null && picked !== h.item_id,
                onClick: () => setPicked(picked === h.item_id ? null : h.item_id),
              })),
            ]} />
          {loc.can_edit && (
            <div className="actions">
              {image && <button onClick={() => setMarking(true)}>סימון אזורים על התמונה</button>}
              <button onClick={() => setAddingInner(true)}>+ אזור בתוך {loc.code}</button>
            </div>
          )}
          {inner.length > 0 && (
            <small className="muted">לוחצים על אזור בתמונה כדי לראות מה יש בו. {areaLoc && <Link to={`/location/${areaLoc.id}`}>לדף של {areaLoc.name} (QR, ספירה)</Link>}</small>
          )}
        </section>
      </div>
      {dialog && <StockDialogView dialog={dialog} onClose={() => setDialog(null)} onDone={reload} />}
      {editing && <LocationEditor value={loc} onClose={() => setEditing(false)} />}
      {addingInner && (
        <LocationEditor value={{ kind: loc.kind, active: true, parent_id: id, team_id: loc.team_id, code: loc.code + '-' }}
          onClose={() => setAddingInner(false)} />
      )}
      {marking && <LocationEditor value={loc} onClose={() => setMarking(false)} />}
    </div>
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
