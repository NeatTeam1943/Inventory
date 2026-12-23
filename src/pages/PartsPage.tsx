import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtQty, isDue, placeName, placeNameByCode } from '../lib/labels';
import type { ItemHome, ItemSummary, Stock } from '../lib/types';
import { ItemPhoto } from '../components/ItemPhoto';
import { LocationImage } from '../components/LocationImage';
import { useLocationImage } from '../lib/images';
import { Badge, Empty, ErrorBox } from '../components/ui';

const inUse = (r: ItemSummary) => Number(r.in_use) + Number(r.away_competition);

export function PartsPage() {
  const { teams, itemTypes, locations, states, can } = useSession();
  const nav = useNavigate();
  const { data, error } = useLoad(() => api.summary(), [], 'summary');
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [loc, setLoc] = useState('');
  const [team, setTeam] = useState('');
  const [faulty, setFaulty] = useState(false);
  const [toCount, setToCount] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [selected, setSelected] = useState<ItemSummary | null>(null);
  const [cabinet, setCabinet] = useState<number | null>(null);

  const badStates = useMemo(() => new Set(states.filter((s) => !s.counts_as_usable).map((s) => s.id)), [states]);
  const rows = useMemo(() => (data ?? []).filter((r) =>
    (showInactive || r.active)
    && (!q || r.name.toLowerCase().includes(q.toLowerCase()) || (r.sku ?? '').toLowerCase().includes(q.toLowerCase()))
    && (!type || r.item_type_id === Number(type))
    && (!loc || r.location_ids.includes(Number(loc)))
    && (!team || (team === '-' ? r.teams.length === 0 : r.teams.includes(team)))
    && (!toCount || isDue(r.next_count_due))
    && (!faulty || r.state_ids.some((s) => badStates.has(s)))), [data, q, type, loc, team, faulty, toCount, showInactive, badStates]);
  const dueCount = (data ?? []).filter((r) => r.active && isDue(r.next_count_due)).length;

  const storage = locations.filter((l) => l.kind === 'storage' && l.active);
  const cab = locations.find((l) => l.id === cabinet) ?? null;
  const cabImage = useLocationImage(cab?.id, cab?.has_image);
  const homes = useLoad<ItemHome[]>(() => (cabinet ? api.homes({ location: cabinet }) : Promise.resolve([])), [cabinet]);
  const inst = useLoad<Stock[]>(() => (selected ? api.stock({ item: selected.id }) : Promise.resolve([])), [selected?.id]);
  const showRow = (s: Stock) => {
    const l = locations.find((x) => x.id === s.location_id);
    setCabinet(l?.kind === 'storage' ? s.location_id : s.home_location_id ?? cabinet);
  };
  const selectItem = async (r: ItemSummary) => {
    setSelected(r);
    const h = await api.homes({ item: r.id });
    if (h.length) setCabinet(h[0].location_id);
  };

  return (
    <div className="split">
      <section className="list-pane">
        <div className="list-head">
        <div className="toolbar">
          <input className="search" placeholder="חיפוש חלק או מק״ט…" value={q} onChange={(e) => setQ(e.target.value)} />
          {(can('inventory.edit_team') || can('inventory.edit_all')) && <Link className="button primary" to="/item/new">+ חלק חדש</Link>}
        </div>
        <div className="filters">
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="סוג חלק">
            <option value="">כל הסוגים</option>
            {itemTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="מיקום">
            <option value="">כל המקומות</option>
            {locations.filter((l) => l.active).map((l) => <option key={l.id} value={l.id}>{placeName(l)}</option>)}
          </select>
          <select value={team} onChange={(e) => setTeam(e.target.value)} aria-label="תחום אחריות">
            <option value="">כל הצוותים</option>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            <option value="-">כללי</option>
          </select>
          <label className="check"><input type="checkbox" checked={faulty} onChange={(e) => setFaulty(e.target.checked)} /> יש תקולים</label>
          {(dueCount > 0 || toCount) && <label className="check"><input type="checkbox" checked={toCount} onChange={(e) => setToCount(e.target.checked)} /> צריך ספירה ({dueCount})</label>}
          <label className="check hide-sm"><input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> גם לא פעילים</label>
        </div>
        </div>
        <ErrorBox error={error} />
        {data && rows.length === 0 && <Empty>לא נמצאו חלקים.</Empty>}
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
                <td className="hide-sm nowrap">{r.home_codes.map(placeNameByCode).join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="image-pane hide-sm">
        <div className="toolbar">
          <select value={cabinet ?? ''} onChange={(e) => setCabinet(e.target.value ? Number(e.target.value) : null)} aria-label="ארון">
            <option value="">בחירת ארון…</option>
            {storage.map((l) => <option key={l.id} value={l.id}>{placeName(l)}</option>)}
          </select>
          {cab && <Link className="nowrap" to={`/location/${cab.id}`}>לדף המקום</Link>}
        </div>
        {selected && (
          <div className="card">
            <ItemPhoto key={selected.id} itemId={selected.id} name={selected.name} small />
            <strong><Link to={`/item/${selected.id}`}>{selected.name}</Link></strong>
            <table className="parts plain">
              <tbody>
                {(inst.data ?? []).map((s) => (
                  <tr key={s.id} className={s.location_id === cabinet ? 'sel' : ''} onClick={() => showRow(s)} style={{ cursor: 'pointer' }}>
                    <td>{placeName(s.location_id, s.location_name)}{s.is_away && s.home_location_id && <span className="muted"> (שייך ל{placeName(s.home_location_id)})</span>}</td>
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
            alt={cab.name}
            marks={(homes.data ?? []).filter((h) => h.image_rect).map((h) => {
              const name = data?.find((d) => d.id === h.item_id)?.name ?? '';
              return { key: String(h.item_id), rect: h.image_rect!, label: name, active: selected?.id === h.item_id, dim: !!selected && selected.id !== h.item_id, onClick: () => nav(`/item/${h.item_id}`) };
            })}
          />
        ) : <Empty>בוחרים חלק מהרשימה או ארון כדי לראות איפה הדברים נמצאים.</Empty>}
      </section>
    </div>
  );
}
