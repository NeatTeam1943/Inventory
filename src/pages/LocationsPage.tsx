import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtAreas, fmtDate, fmtPieces, fmtQty, areaLabelName, kindLabel, placeName } from '../lib/labels';
import { areaMark, useAreaMark } from '../lib/areaLabels';
import { byName, pathTo, photoOf, withInner } from '../lib/places';
import type { AreaLabel, Kind, Location, Rect, Stock } from '../lib/types';
import { AreaEditor, compressImage, LocationImage, RectPicker, type Area } from '../components/LocationImage';
import { PlaceSelect } from '../components/PlaceSelect';
import { PhotoInput } from '../components/PhotoInput';
import { rememberLocationImage, useLocationImage } from '../lib/images';
import { StockDialogView, type StockDialog } from '../components/StockDialogs';
import { TakeDialog } from '../components/TakeDialog';
import { Badge, Empty, ErrorBox, Field, Modal, MoreActions, useAction } from '../components/ui';

// every place inside this one, at any depth
export function descendants(all: Location[], id: number): number[] {
  const out: number[] = [];
  const walk = (p: number) => all.filter((l) => l.parent_id === p).forEach((c) => { if (!out.includes(c.id)) { out.push(c.id); walk(c.id); } });
  walk(id);
  return out;
}

export function LocationsPage() {
  const { locations, can, teams, areaLabel, reloadLookups } = useSession();
  const a = useAction();
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Partial<Location> | null>(null);
  const mayCreate = can('inventory.edit_team') || can('inventory.edit_all');
  const list = locations.filter((l) => showInactive || l.active);
  // places inside another place are shown on their parent's card, not as cards of their own
  const shownIds = new Set(list.map((l) => l.id));
  const top = list.filter((l) => !l.parent_id || !shownIds.has(l.parent_id));
  const insideOf = (id: number) => list.filter((c) => c.parent_id === id).sort(byName);
  // the cards whose areas are open (issue 92)
  const [open, setOpen] = useState<number[]>([]);
  const toggle = (id: number) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const pieces = (l: Location) => fmtPieces([l.id, ...descendants(locations, l.id)].reduce((t, id) => t + Number(locations.find((x) => x.id === id)?.total_quantity ?? 0), 0));
  const areasButton = (l: Location) => insideOf(l.id).length > 0 && (
    <button type="button" className="areas-toggle" aria-expanded={open.includes(l.id)} aria-label={`${fmtAreas(insideOf(l.id).length)} בתוך ${l.name}`} onClick={() => toggle(l.id)}>
      {fmtAreas(insideOf(l.id).length)}
    </button>
  );
  const areasPanel = (l: Location) => open.includes(l.id) && insideOf(l.id).length > 0 && (
    <div className="areas-panel" role="group" aria-label={`אזורים בתוך ${l.name}`}>
      <div className="muted">בתוך {l.name}</div>
      <div className="areas-list">
        {insideOf(l.id).map((c) => (
          <Fragment key={c.id}>
            <div className={'area-row' + (c.active ? '' : ' inactive')}>
              <Link to={`/location/${c.id}`}><strong>{c.name}</strong> <span className="muted">{pieces(c)}</span></Link>
              {areasButton(c)}
            </div>
            {areasPanel(c)}
          </Fragment>
        ))}
      </div>
    </div>
  );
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
          {k === 'storage' && can('inventory.manage') && (
            <div className="area-label-choice">
              <label>מה כתוב על האזורים בתמונות
                <select value={areaLabel} disabled={a.busy} onChange={(e) => { const v = e.target.value as AreaLabel; a.run(async () => { await api.setDefaultAreaLabel(v); await reloadLookups(); }); }}>
                  {(Object.keys(areaLabelName) as AreaLabel[]).map((v) => <option key={v} value={v}>{areaLabelName[v]}</option>)}
                </select>
              </label>
              <small className="muted">לכולם, בכל האחסון הקבוע. אפשר לשנות למקום או לאזור אחד בעריכה שלו.</small>
              <ErrorBox error={a.error} />
            </div>
          )}
          <div className="cards">
            {top.filter((l) => l.kind === k).map((l) => (
              <Fragment key={l.id}>
                <div className={'loc-card' + (l.active ? '' : ' inactive')}>
                  {l.thumb ? <img src={l.thumb} alt="" loading="lazy" /> : <div className="noimg small">{l.name.slice(0, 2)}</div>}
                  <div>
                    <Link className="card-link" to={`/location/${l.id}`}><strong>{l.name}</strong></Link>
                    <div className="muted">
                      {pieces(l)}
                      {l.team_id && <> · {teams.find((t) => t.id === l.team_id)?.name}</>}
                      {l.next_count_due && new Date(l.next_count_due) < new Date() && <span className="warn"> · צריך ספירה</span>}
                    </div>
                    {areasButton(l)}
                  </div>
                </div>
                {areasPanel(l)}
              </Fragment>
            ))}
            {top.filter((l) => l.kind === k).length === 0 && <Empty>אין.</Empty>}
          </div>
        </section>
      ))}
      {editing && <LocationEditor value={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

// Marking areas gets a wide window of its own, so the photo is big (issue 54).
// startMarking opens it directly; otherwise it is a step inside the form.
export function LocationEditor({ value, onClose, onSaved, startMarking = false }: { value: Partial<Location>; onClose: () => void; onSaved?: (id: number) => void; startMarking?: boolean }) {
  const { teams, locations, areaLabel, me, can, reloadLookups } = useSession();
  const [l, setL] = useState<Partial<Location>>({ ...value, team_id: value.id ? value.team_id : (can('inventory.edit_all') ? null : me?.team ?? null) });
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [rect, setRect] = useState<Rect | null>(value.image_rect ?? null);
  const children = value.id ? locations.filter((c) => c.parent_id === value.id && c.active) : [];
  const [areas, setAreas] = useState<Area[]>(() => children.map((c) => ({ key: 'loc-' + c.id, id: c.id, code: c.code, name: c.name, rect: c.image_rect })));
  const [marking, setMarking] = useState(startMarking);
  const a = useAction();
  const set = <K extends keyof Location>(k: K, v: Location[K] | null) => setL((p) => ({ ...p, [k]: v }));
  const current = useLocationImage(l.id, l.has_image);
  const parent = locations.find((x) => x.id === l.parent_id);
  // a drawer usually has no photo of its own: it is shown on the photo of its cabinet
  // what its areas show when it has no choice of its own
  const inherited = pathTo(locations, parent?.id ?? null).reverse().find((x) => x.area_label)?.area_label ?? (l.kind === 'storage' ? areaLabel : 'name');
  const onPhoto = photoOf(locations, parent?.id ?? null);
  const parentImage = useLocationImage(onPhoto?.place.id, onPhoto?.place.has_image);
  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const u = URL.createObjectURL(photo); setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  const changeParent = (id: number | null) => { set('parent_id', id); setRect(id === value.parent_id ? value.image_rect ?? null : null); };
  // permanent storage can only be inside permanent storage; anything can be inside it (issue 47)
  const fits = (p: Location | undefined, kind = l.kind) => !p || kind !== 'storage' || p.kind === 'storage';
  const own = l.id ? withInner(locations, l.id) : new Set<number>();   // a place can't be inside itself or its own areas
  // the drawers marked on that photo: tapping one puts this place in it, no marking needed (issue 83)
  const drawers = locations.filter((c) => c.parent_id === onPhoto?.place.id && c.active && c.image_rect && !own.has(c.id) && fits(c));
  const drawerMark = useAreaMark(drawers);
  const changeKind = (kind: Kind) => { set('kind', kind); if (!fits(parent, kind)) changeParent(null); };
  // what an earlier try already created: a second try after a lost connection must not create it twice
  const made = useRef(new Map<string, number>());
  const save = async () => {
    if (areas.some((ar) => !ar.name.trim())) throw new Error('לכל אזור צריך שם');
    const id = await api.saveLocation({ ...l, id: l.id ?? made.current.get('self') });
    made.current.set('self', id);
    if (photo) {
      const [data, thumb] = await Promise.all([compressImage(photo), compressImage(photo, 160, 50_000)]);
      await api.setLocationImage(id, data, thumb);
      rememberLocationImage(id, data);
    }
    // the areas marked on this photo = places inside this one
    for (const ar of areas) {
      const was = children.find((c) => c.id === ar.id);
      let cid = ar.id;
      if (!was || was.name !== ar.name.trim()) {
        cid = await api.saveLocation(was ? { ...was, name: ar.name.trim(), kind: was.kind === 'storage' ? l.kind : was.kind }
          : { id: made.current.get(ar.key), code: '', name: ar.name.trim(), kind: l.kind, team_id: l.team_id ?? null, parent_id: id, active: true });
        made.current.set(ar.key, cid);
      }
      if (JSON.stringify(ar.rect ?? null) !== JSON.stringify(was?.image_rect ?? null)) await api.setLocationRect(cid!, ar.rect);
    }
    const project = l.kind === 'temporary' && !!l.is_project;
    if (project !== !!value.is_project) await api.setLocationProject(id, project);
    if ((l.area_label ?? null) !== (value.area_label ?? null)) await api.setLocationAreaLabel(id, l.area_label ?? null);
    const before = l.parent_id === value.parent_id ? value.image_rect ?? null : null;
    if (JSON.stringify(rect) !== JSON.stringify(before) && (rect === null || l.parent_id)) await api.setLocationRect(id, rect);
    await reloadLookups();
    onSaved?.(id);
    onClose();
  };
  const shown = preview ?? current;
  if (marking && shown) {
    const back = startMarking ? onClose : () => setMarking(false);
    return (
      <Modal wide title={l.name?.trim() ? `סימון אזורים: ${l.name.trim()}` : 'סימון אזורים'} onClose={back}>
        <AreaEditor src={shown} areas={areas} onChange={setAreas}
          newArea={(n) => ({ code: '', name: `אזור ${n}` })} />
        <ErrorBox error={a.error} />
        <div className="actions">
          {startMarking
            ? <button className="primary" disabled={a.busy} onClick={() => a.run(save)}>{a.busy ? 'שומר…' : 'שמירה'}</button>
            : <button className="primary" onClick={back}>סיום הסימון</button>}
        </div>
      </Modal>
    );
  }
  return (
    <Modal title={l.id ? 'עריכת מקום' : 'מקום חדש'} onClose={onClose}>
      <Field label="שם *"><input value={l.name ?? ''} onChange={(e) => set('name', e.target.value)} placeholder="למשל: ארון חשמל" autoFocus={!l.id} /></Field>
      <Field label="תיאור / הערה"><input value={l.description ?? ''} onChange={(e) => set('description', e.target.value)} /></Field>
      <div className="grid2">
        <Field label="סוג">
          <select value={l.kind} onChange={(e) => changeKind(e.target.value as Kind)}>
            {(['storage', 'temporary', 'competition'] as Kind[]).map((k) => <option key={k} value={k}>{kindLabel[k]}</option>)}
          </select>
        </Field>
        <Field label="צוות אחראי">
          <select value={l.team_id ?? ''} onChange={(e) => set('team_id', e.target.value || null)}>
            {can('inventory.edit_all') && <option value="">כללי</option>}
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="בתוך (לא חובה)" hint={l.kind === 'storage' ? 'אחסון קבוע יכול להיות רק בתוך אחסון קבוע אחר' : undefined}>
          <PlaceSelect label="בתוך" empty="—" value={l.parent_id ?? ''} onChange={(v) => changeParent(v || null)}
            options={locations.filter((x) => !own.has(x.id) && (x.id === l.parent_id || (x.active && fits(x))))} />
        </Field>
        <Field label="ספירה כל (ימים)"><input type="number" min="1" value={l.count_interval_days ?? ''} onChange={(e) => set('count_interval_days', e.target.value ? Number(e.target.value) : null)} /></Field>
      </div>
      <div className="field">   {/* not a <label>: it holds two buttons */}
        <span>תמונה של המקום</span>
        <div className="photo-field">
          {shown ? <img src={shown} alt="" /> : <div className="noimg small">אין</div>}
          <div className="photo-buttons">
            <PhotoInput pickLabel={shown ? 'החלפת תמונה' : 'בחירת תמונה'} onPhoto={setPhoto} />
          </div>
        </div>
      </div>
      {shown && (
        <div className="field">
          <span>אזורים בתוך המקום (מדפים, מגירות…)</span>
          <div className="areas-summary">
            <button type="button" onClick={() => setMarking(true)}>סימון אזורים על התמונה</button>
            {areas.length > 0 && <small>{fmtAreas(areas.length)}</small>}
          </div>
        </div>
      )}
      {parent && (
        <div className="field">   {/* not a <label>: it would pass a click on the photo to the "clear" button */}
          <span>איפה זה בתוך {placeName(parent)}</span>
          {parentImage && onPhoto ? (
            onPhoto.place.id === parent.id
              ? <RectPicker src={parentImage} value={rect} onChange={setRect}
                  hint={drawers.length ? 'לוחצים על מגירה כדי לבחור אותה, או גוררים על מקום ריק כדי לסמן. לא חובה.' : 'לא חובה: גוררים על התמונה כדי לסמן איפה המקום הזה נמצא.'}
                  others={drawers.map((c) => ({ c, m: drawerMark(c) })).map(({ c, m }) => (
                    <button type="button" key={c.id} className={'mark place' + (m.content ? ' content' : '') + (rect ? ' still' : '')} title={m.title} aria-label={m.title} onClick={() => changeParent(c.id)}
                      style={{ left: `${c.image_rect!.x * 100}%`, top: `${c.image_rect!.y * 100}%`, width: `${c.image_rect!.w * 100}%`, height: `${c.image_rect!.h * 100}%` }}>
                      {m.label && <span dir={m.content ? 'auto' : undefined}>{m.label}</span>}
                    </button>
                  ))} />
              : <>
                  <LocationImage src={parentImage} alt={onPhoto.place.name} onEmpty={() => changeParent(onPhoto.place.id)}
                    marks={drawers.map((c) => ({ key: String(c.id), rect: c.image_rect!, ...drawerMark(c), place: true, active: c.id === onPhoto.area?.id, onClick: () => changeParent(c.id) }))} />
                  <small>לוחצים על מגירה אחרת כדי להחליף, או על מקום ריק בתמונה כדי לבטל.</small>
                </>
          ) : <small className="muted">ל{parent.name} אין עדיין תמונה. אחרי שמוסיפים לו תמונה אפשר לסמן עליה איפה נמצא המקום הזה.</small>}
        </div>
      )}
      {(parent || children.length > 0) && (
        <Field label={parent ? 'מה כתוב על האזור בתמונה' : 'מה כתוב על האזורים בתמונה'} hint={parent && children.length > 0 ? 'גם על האזורים שבתוכו' : undefined}>
          <select value={l.area_label ?? ''} onChange={(e) => set('area_label', (e.target.value || null) as AreaLabel | null)}>
            <option value="">{parent ? `כמו ${parent.name}` : 'ברירת המחדל'} ({areaLabelName[inherited]})</option>
            {(Object.keys(areaLabelName) as AreaLabel[]).map((v) => <option key={v} value={v}>{areaLabelName[v]}</option>)}
          </select>
        </Field>
      )}
      {l.kind === 'temporary' && (
        <label className="check"><input type="checkbox" checked={!!l.is_project} onChange={(e) => set('is_project', e.target.checked)} /> פרויקט (נשאר ברשימות גם כשהוא ריק)</label>
      )}
      <label className="check"><input type="checkbox" checked={l.active ?? true} onChange={(e) => set('active', e.target.checked)} /> פעיל (מופיע ברשימות)</label>
      <ErrorBox error={a.error} />
      <div className="actions">
        <button className="primary" disabled={a.busy || !l.name?.trim()} onClick={() => a.run(save)}>{a.busy ? 'שומר…' : 'שמירה'}</button>
      </div>
    </Modal>
  );
}

export function LocationPage() {
  const id = Number(useParams().id);
  const nav = useNavigate();
  const { locations, areaLabel, can, reloadLookups } = useSession();
  const loc = locations.find((l) => l.id === id);
  // a place and everything inside it (its areas) are one page (issue 25)
  const ids = [id, ...descendants(locations, id)];
  const key = ids.join(',');
  const here = useLoad(() => api.stock({ location: ids }), [key], `place-stock:${key}`);
  const belongsAll = useLoad(() => api.stock({ home: ids, away: true }), [key], `place-away:${key}`);
  const homes = useLoad(() => api.homes({ location: ids }), [key], `place-homes:${key}`);
  const [area, setArea] = useState<number | null>(null);
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  const [params, setParams] = useSearchParams();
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
  // ?take=1 comes from scanning this place's label
  const mayTake = can('inventory.move') && (here.data ?? []).length > 0;
  const setTaking = (on: boolean) => setParams(on ? { take: '1' } : {}, { replace: true });
  const awayHere = (here.data ?? []).filter((s) => s.is_away).length;
  const awayIn = [...new Set((here.data ?? []).filter((s) => s.is_away).map((s) => s.location_id))];
  const partsHere = here.data?.map((s) => ({ name: s.item_name, stock_location_ids: [s.location_id] }));
  const names = new Map((here.data ?? []).concat(belongs.data ?? []).map((s) => [s.item_id, s.item_name]));

  const addNew = () => setDialog({ kind: 'add', itemId: null, homes: [], locationId: area ?? id });
  const uploadImage = async (f: File) => {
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
          {parentLoc && <div className="crumb"><Link to={`/location/${parentLoc.id}`}>{placeName(parentLoc)}</Link> ›</div>}
          <h1>{loc.name} {!loc.active && <span className="muted">(לא פעיל)</span>}</h1>
          <div className="chips">
            <Badge>{loc.is_project ? 'פרויקט' : kindLabel[loc.kind]}</Badge>
            {loc.next_count_due && <Badge color={new Date(loc.next_count_due) < new Date() ? '#c62828' : undefined}>ספירה הבאה {fmtDate(loc.next_count_due)}</Badge>}
            {loc.last_counted_at && <Badge>נספר {fmtDate(loc.last_counted_at)}</Badge>}
          </div>
          {loc.description && <p>{loc.description}</p>}
        </div>
        <div className="actions">
          {loc.kind === 'storage' && mayTake && <button className="primary" onClick={() => setTaking(true)}>לקחת מכאן</button>}
          {can('inventory.move') && awayHere > 0 && (
            <button className={loc.kind === 'storage' ? '' : 'primary'} disabled={a.busy} onClick={() => window.confirm('להחזיר כל מה שכאן לבית שלו?') && a.run(async () => { for (const l of awayIn) await api.returnLocationHome(l); }, reload)}>
              להחזיר הכל למקום ({awayHere})
            </button>
          )}
          {loc.kind === 'temporary' && can('inventory.move') && awayHere > 0 && (
            <button disabled={a.busy} onClick={() => a.run(async () => { nav(`/packing/${await api.createReturnList(id)}`); })}>החזרה עם צ׳קליסט</button>
          )}
          {loc.kind !== 'storage' && can('inventory.move') && (
            <button onClick={() => setDialog({ kind: 'bring', locationId: area ?? id, locationName: placeName(area ?? id) })}>+ העברת חלק לכאן</button>
          )}
          {loc.kind === 'storage' && can('inventory.adjust') && <button onClick={addNew}>+ הכנסת חלק לכאן</button>}
          <MoreActions>
            {loc.kind !== 'storage' && can('inventory.adjust') && <button onClick={addNew}>הוספת מלאי חדש לכאן</button>}
            {can('inventory.move') && (here.data ?? []).length > 0 && <button onClick={() => setDialog({ kind: 'moveAll', locationId: id, locationName: loc.name })}>להעביר הכל ל…</button>}
            {can('inventory.adjust') && <button disabled={a.busy} onClick={() => a.run(() => api.markCounted(id), reload)}>סיימנו לספור</button>}
            <Link className="button" to={`/labels?ids=${id}`}>תווית QR</Link>
            {loc.can_edit && <button onClick={() => setEditing(true)}>עריכה</button>}
            {loc.can_edit && <PhotoInput pickLabel="בחירת תמונה" disabled={a.busy} onPhoto={uploadImage} />}
            {can('inventory.manage') && (
              <button className="danger" onClick={() => window.confirm(ids.length > 1 ? `למחוק את ${loc.name} ואת ${ids.length === 2 ? 'האזור' : `${ids.length - 1} האזורים`} שבתוכו?` : 'למחוק את המקום?') && a.run(async () => { await api.deleteLocation(id); await reloadLookups(); nav('/locations'); })}>מחיקה</button>
            )}
          </MoreActions>
        </div>
      </div>
      <ErrorBox error={a.error ?? here.error} />
      <div className="split">
        <section className="list-pane">
          <h2>מה יש כאן{areaLoc && <> · {areaLoc.name}</>} {(picked || area) && <button className="link" onClick={() => { setPicked(null); setArea(null); }}>(הכל)</button>}</h2>
          {/* many areas (a wall of drawers) are a short list instead of a wall of buttons (issue 78) */}
          {inner.length > 12 && (
            <select className="area-select" value={area ?? ''} onChange={(e) => setArea(e.target.value ? Number(e.target.value) : null)} aria-label={`אזור בתוך ${loc.name}`}>
              <option value="">כל האזורים ({inner.length})</option>
              {[...inner].sort(byName).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
          {inner.length > 0 && inner.length <= 12 && (
            <div className="chips">
              {inner.map((c) => (
                <button key={c.id} className={'chip' + (area === c.id ? ' on' : '')} onClick={() => setArea(area === c.id ? null : c.id)}>{c.name}</button>
              ))}
            </div>
          )}
          {here.data && shownStock.length === 0 && <Empty>{area ? 'ריק באזור הזה.' : 'ריק.'}</Empty>}
          {shownStock.length > 0 && (
          <div className="table-scroll">
          <table className="parts compact">
            <thead><tr><th>חלק</th><th>כמות</th>{inner.length > 0 && !area && <th>איפה בפנים</th>}<th>מצב</th><th className="hide-sm">שייך ל</th><th></th></tr></thead>
            <tbody>
              {shownStock.map((s) => (
                <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                  <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link>{s.notes && <div className="muted">{s.notes}</div>}</td>
                  <td className="qty">{fmtQty(s.quantity)}</td>
                  {inner.length > 0 && !area && <td data-label="איפה">{areaOf(s.location_id) ? <button className="link" onClick={() => setArea(s.location_id)}>{areaOf(s.location_id)!.name}</button> : '—'}</td>}
                  <td><Badge color={s.state_color}>{s.state_name}</Badge></td>
                  <td className="hide-sm">{s.is_away ? placeName(s.home_location_id, s.home_name ?? '') : s.home_location_id ? 'כאן' : '—'}</td>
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
              <table className="parts compact">
                <thead><tr><th>חלק</th><th>כמות</th><th>איפה</th><th>חוזר עד</th><th></th></tr></thead>
                <tbody>
                  {belongs.data!.map((s) => (
                    <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                      <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link></td>
                      <td className="qty">{fmtQty(s.quantity)}</td>
                      <td data-label="איפה"><Link to={`/location/${s.location_id}`}>{placeName(s.location_id, s.location_name)}</Link></td>
                      <td data-label="חוזר עד">{fmtDate(s.expected_return_at)}</td>
                      <td className="row-actions">{can('inventory.move') && <button onClick={() => a.run(() => api.returnHome(s.id), reload)}>החזרה</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          )}
        </section>
        <section className={'image-pane' + (image ? ' has-image' : '')}>
          <LocationImage src={image} alt={loc.name}
            onEmpty={area != null || picked != null ? () => { setPicked(null); setArea(null); } : undefined}
            marks={[
              ...inner.filter((c) => c.image_rect).map((c) => ({
                key: 'loc-' + c.id, rect: c.image_rect!, ...areaMark(locations, areaLabel, c, partsHere), place: true,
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
              <button onClick={() => setAddingInner(true)}>+ אזור בתוך {loc.name}</button>
            </div>
          )}
          {inner.length > 0 && (
            <small className="muted">לוחצים על אזור בתמונה כדי לראות מה יש בו. {areaLoc && <Link to={`/location/${areaLoc.id}`}>לדף של {areaLoc.name} (QR, ספירה)</Link>}</small>
          )}
        </section>
      </div>
      {dialog && <StockDialogView dialog={dialog} onClose={() => setDialog(null)} onDone={reload} />}
      {params.has('take') && mayTake && <TakeDialog key={id} place={loc} rows={here.data!} onClose={() => setTaking(false)} onDone={reload} />}
      {editing && <LocationEditor value={loc} onClose={() => setEditing(false)} />}
      {addingInner && (
        <LocationEditor value={{ kind: loc.kind, active: true, parent_id: id, team_id: loc.team_id, code: '' }}
          onClose={() => setAddingInner(false)} />
      )}
      {marking && <LocationEditor startMarking value={loc} onClose={() => setMarking(false)} />}
    </div>
  );
}

export function AwayPage() {
  const { can } = useSession();
  const away = useLoad(() => api.stock({ away: true }), [], 'away');
  const a = useAction();
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  // one unit goes straight back; more than one asks how many
  const giveBack = (s: Stock) => (Number(s.quantity) > 1 ? setDialog({ kind: 'return', stock: s }) : a.run(() => api.returnHome(s.id), away.reload));
  const rows = [...(away.data ?? [])].sort((x, y) => Number(y.is_overdue) - Number(x.is_overdue) || (x.away_since ?? '').localeCompare(y.away_since ?? ''));
  return (
    <div className="page">
      <h1>מחוץ למקום</h1>
      <p className="muted">כל מה שלא נמצא בבית שלו: על רובוט, בארגז שיצא איתנו או בכל מקום זמני. באיחור למעלה.</p>
      <ErrorBox error={away.error ?? a.error} />
      {away.data && rows.length === 0 && <Empty>הכל במקום.</Empty>}
      <div className="table-scroll">
      <table className="parts compact">
        <thead><tr><th>חלק</th><th>כמות</th><th>איפה</th><th>שייך ל</th><th className="hide-sm">מאז</th><th>חוזר עד</th><th></th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
              <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link>{s.away_reason && <div className="muted">{s.away_reason}</div>}</td>
              <td className="qty">{fmtQty(s.quantity)}</td>
              <td data-label="איפה"><Link to={`/location/${s.location_id}`}>{placeName(s.location_id, s.location_name)}</Link></td>
              <td data-label="שייך ל">{placeName(s.home_location_id, s.home_name ?? '')}</td>
              <td className="hide-sm">{fmtDate(s.away_since)}</td>
              <td data-label="חוזר עד">{fmtDate(s.expected_return_at)}</td>
              <td className="row-actions">{can('inventory.move') && <button disabled={a.busy} onClick={() => giveBack(s)}>החזרה</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {dialog && <StockDialogView dialog={dialog} onClose={() => setDialog(null)} onDone={away.reload} />}
    </div>
  );
}
