import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtQty, isDue, placeName } from '../lib/labels';
import { areaMark } from '../lib/areaLabels';
import { pathTo, photoOf, withInner } from '../lib/places';
import type { ItemHome, ItemSummary, Me, Stock, Team } from '../lib/types';
import { ItemPhoto } from '../components/ItemPhoto';
import { LocationImage } from '../components/LocationImage';
import { MultiSelect } from '../components/MultiSelect';
import { PlaceSelect } from '../components/PlaceSelect';
import { useLocationImage } from '../lib/images';
import { Badge, Empty, ErrorBox } from '../components/ui';

const inUse = (r: ItemSummary) => Number(r.in_use) + Number(r.away_competition);

// The list opens on the parts of my team and the general ones, which are for everyone (issue 99).
// Captains, mentors and admins work with all the teams, so for them nothing is filtered.
function myTeamFilter(me: Me | null, teams: Team[]): string[] {
  if (!me?.team || me.is_admin || me.position === 'captain' || me.position === 'mentor') return [];
  return teams.some((t) => t.id === me.team) ? [me.team, '-'] : [];
}
// What was picked instead is kept until the site is opened again, also when coming back from a part's page.
let pickedTeams: { who: string; ids: string[] } | null = null;

export function PartsPage() {
  const { me, teams, itemTypes, locations, areaLabel, states, can } = useSession();
  const nav = useNavigate();
  const { data, error } = useLoad(() => api.summary(), [], 'summary');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [loc, setLoc] = useState<number | ''>('');
  const [teamIds, setTeamIds] = useState<string[]>(() => (pickedTeams && pickedTeams.who === me?.id ? pickedTeams.ids : myTeamFilter(me, teams)));   // '-' = parts of no team
  const pickTeams = (ids: string[]) => { if (me) pickedTeams = { who: me.id, ids }; setTeamIds(ids); };
  const [faulty, setFaulty] = useState(false);
  const [toCount, setToCount] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [selected, setSelected] = useState<ItemSummary | null>(null);
  const [cabinet, setCabinet] = useState<number | null>(null);

  const badStates = useMemo(() => new Set(states.filter((s) => !s.counts_as_usable).map((s) => s.id)), [states]);
  const inLoc = useMemo(() => (loc ? withInner(locations, loc) : null), [loc, locations]);
  const rows = useMemo(() => (data ?? []).filter((r) =>
    (showInactive || r.active)
    && (!q || r.name.toLowerCase().includes(q.toLowerCase()) || (r.sku ?? '').toLowerCase().includes(q.toLowerCase()))
    && (!type || r.item_type_id === Number(type))
    && (!inLoc || r.stock_location_ids.some((l) => inLoc.has(l)))
    && (!teamIds.length || (r.teams.length ? r.teams.some((t) => teamIds.includes(t)) : teamIds.includes('-')))
    && (!toCount || isDue(r.next_count_due))
    && (!faulty || r.state_ids.some((s) => badStates.has(s)))), [data, q, type, inLoc, teamIds, faulty, toCount, showInactive, badStates]);
  const dueCount = (data ?? []).filter((r) => r.active && isDue(r.next_count_due)).length;

  const cab = locations.find((l) => l.id === cabinet) ?? null;
  // cabinets and their areas, and also the place that is open now (a robot, for example)
  const open = new Set(pathTo(locations, cabinet).map((l) => l.id));
  const shelves = locations.filter((l) => (l.kind === 'storage' && l.active) || open.has(l.id));
  // an area without a photo of its own is shown on the photo of its cabinet
  const view = photoOf(locations, cabinet);
  const viewId = view?.place.id;
  const cabImage = useLocationImage(viewId, view?.place.has_image);
  const homes = useLoad<ItemHome[]>(() => (viewId ? api.homes({ location: viewId }) : Promise.resolve([])), [viewId]);
  const inst = useLoad(async () => {
    if (!selected) return null;
    const [stock, itemHomes] = await Promise.all([api.stock({ item: selected.id }), api.homes({ item: selected.id })]);
    return { item: selected.id, stock, itemHomes };
  }, [selected?.id]);
  const shown = inst.data && inst.data.item === selected?.id ? inst.data : null;   // not the part picked before
  // one step out: from an area to the photo with all the areas around it (issue 75)
  const outer = view?.area ? view.place : pathTo(locations, cabinet).slice(-2, -1)[0];
  // Choosing a place, in the list's filter or on the photo side, shows it on both: its photo, and only the parts in it (issue 76).
  const choosePlace = (id: number | '') => {
    setLoc(id);
    setCabinet(id || null);
    const inside = id ? withInner(locations, id) : null;
    if (inside && selected && !selected.stock_location_ids.some((l) => inside.has(l))) {
      setSelected(null);
      openedFor.current = null;
    }
  };
  // Going out widens the list too, but only when the list is limited to something in there.
  const goOut = () => {
    if (!outer) return;
    if (loc && withInner(locations, outer.id).has(loc)) choosePlace(outer.id);
    else setCabinet(outer.id);
  };
  // A picked part opens the photo of a place that has it; only a part with no stock opens its home (issue 67).
  const openFirst = (d: { stock: Stock[]; itemHomes: ItemHome[] }) => {
    const rank = (s: Stock) => (!inLoc || inLoc.has(s.location_id) ? 0 : 4) + (s.location_kind === 'storage' ? 0 : 2) + (s.counts_as_usable ? 0 : 1);
    const first = [...d.stock].sort((x, y) => rank(x) - rank(y))[0];
    setCabinet(first?.location_id ?? d.itemHomes[0]?.location_id ?? null);
  };
  const openedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!shown || openedFor.current === shown.item) return;   // a background refresh keeps the photo that is open
    openedFor.current = shown.item;
    openFirst(shown);
  }, [shown]);
  const selectItem = (r: ItemSummary) => {
    if (shown?.item === r.id) openFirst(shown);
    setSelected(r);
  };
  const whereIs = (r: ItemSummary) => {
    const at = locations.filter((l) => r.stock_location_ids.includes(l.id));
    const stored = at.filter((l) => l.kind === 'storage');
    return (stored.length ? stored : at).map((l) => placeName(l)).join(', ');
  };

  return (
    <div className="split">
      <section className="list-pane">
        <div className="list-head">
        <div className="toolbar">
          <input className="search" placeholder="חיפוש חלק או מק״ט…" value={q} onChange={(e) => setQ(e.target.value)} />
          {(can('inventory.edit_team') || can('inventory.edit_all')) && <Link className="button primary" data-tour="new-item" to="/item/new">+ חלק חדש</Link>}
        </div>
        <div className="filters">
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="סוג חלק">
            <option value="">כל הסוגים</option>
            {itemTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <PlaceSelect label="מיקום" empty="כל המקומות" options={locations.filter((l) => l.active)} value={loc} onChange={choosePlace} />
          <MultiSelect label="תחום אחריות" all="כל הצוותים" value={teamIds} onChange={pickTeams}
            options={[...teams.map((t) => ({ id: t.id, name: t.name })), { id: '-', name: 'כללי' }]} />
          <label className="check"><input type="checkbox" checked={faulty} onChange={(e) => setFaulty(e.target.checked)} /> יש תקולים</label>
          {(dueCount > 0 || toCount) && <label className="check"><input type="checkbox" checked={toCount} onChange={(e) => setToCount(e.target.checked)} /> צריך ספירה ({dueCount})</label>}
          <label className="check hide-sm"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> גם לא פעילים</label>
        </div>
        {loc && <div className="only-here">רק מה שנמצא ב: <strong>{placeName(loc)}</strong> <button className="link" onClick={() => setLoc('')}>הצגת כל החלקים</button></div>}
        </div>
        <ErrorBox error={error} />
        {data && rows.length === 0 && (
          <Empty>
            {loc ? 'לא נמצאו חלקים במקום הזה.' : 'לא נמצאו חלקים.'}
            {teamIds.length > 0 && <> <button className="link" onClick={() => pickTeams([])}>חיפוש בכל הצוותים</button></>}
          </Empty>
        )}
        <table className="parts">
          <thead>
            <tr><th>חלק</th><th>זמין</th><th>בשימוש</th><th className="hide-sm">תקול</th><th className="hide-sm">מקום</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={selected?.id === r.id ? 'sel' : ''} onClick={() => (window.innerWidth < 900 ? nav(`/item/${r.id}`) : selectItem(r))}>
                <td>
                  <Link to={`/item/${r.id}`} onClick={(e) => e.stopPropagation()}>{r.name}</Link>
                  {!r.active && <span className="muted"> (לא פעיל)</span>}
                  {r.active && isDue(r.next_count_due) && <span className="warn"> · צריך ספירה</span>}
                  {r.has_overdue && <span className="warn" title="משהו לא חזר בזמן"> ⏰</span>}
                </td>
                <td>{fmtQty(r.available)}</td>
                {/* what is packed for a competition is in use too, exactly like on a robot */}
                <td>
                  {inUse(r) > 0 && fmtQty(inUse(r))}
                  {Number(r.away_competition) > 0 && <div className="muted packed-note">{fmtQty(r.away_competition)} בארגזים</div>}
                </td>
                <td className="hide-sm">{Number(r.not_usable) ? <span className="bad">{fmtQty(r.not_usable)}</span> : ''}</td>
                <td className="hide-sm nowrap">{whereIs(r)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="image-pane hide-sm">
        <div className="toolbar">
          <PlaceSelect label="ארון" empty="בחירת ארון…" options={shelves} value={cabinet ?? ''} onChange={choosePlace} />
          {cab && <Link className="nowrap" to={`/location/${cab.id}`}>לדף המקום</Link>}
        </div>
        {outer && <button className="go-out" onClick={goOut}>→ חזרה לכל האזורים ב{outer.name}</button>}
        {selected && (
          <div className="card">
            <ItemPhoto key={selected.id} itemId={selected.id} name={selected.name} small />
            <strong><Link to={`/item/${selected.id}`}>{selected.name}</Link></strong>
            <table className="parts plain">
              <tbody>
                {(shown?.stock ?? []).map((s) => (
                  <tr key={s.id} className={s.location_id === cabinet ? 'sel' : ''} onClick={() => setCabinet(s.location_id)} style={{ cursor: 'pointer' }}>
                    <td>
                      <button className="link" title="הצגה בתמונה">{placeName(s.location_id, s.location_name)}</button>
                      {s.is_away && s.home_location_id && (
                        <span className="muted"> (שייך ל<button className="link" title="הצגה בתמונה" onClick={(e) => { e.stopPropagation(); setCabinet(s.home_location_id); }}>{placeName(s.home_location_id)}</button>)</span>
                      )}
                    </td>
                    <td>{fmtQty(s.quantity)}</td>
                    <td><Badge color={s.state_color}>{s.state_name}</Badge></td>
                    <td className="muted">{s.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {cab ? (
          <LocationImage
            src={cabImage}
            alt={view?.place.name ?? cab.name}
            onEmpty={outer && goOut}
            marks={[
              // the whole cabinet: all its areas, to open one; inside an area: only that one
              ...locations.filter((l) => l.image_rect && (view?.area ? l.id === view.area.id : l.active && l.parent_id === viewId)).map((l) => ({
                key: 'loc-' + l.id, rect: l.image_rect!, ...areaMark(locations, areaLabel, l, data), place: true,
                active: !!view?.area, dim: !view?.area && !!selected,
                onClick: () => choosePlace(l.id),
              })),
              ...(homes.data ?? []).filter((h) => h.image_rect && h.location_id === viewId).map((h) => {
              const name = data?.find((d) => d.id === h.item_id)?.name ?? '';
              return { key: String(h.item_id), rect: h.image_rect!, label: name, active: !view?.area && selected?.id === h.item_id, dim: !!view?.area || (!!selected && selected.id !== h.item_id), onClick: () => nav(`/item/${h.item_id}`) };
            })]}
          />
        ) : <Empty>בוחרים חלק מהרשימה או ארון כדי לראות איפה הדברים נמצאים.</Empty>}
      </section>
    </div>
  );
}
