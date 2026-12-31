import { Link } from 'react-router-dom';
import type { StockDialog } from '../../components/stock';
import { Badge, Empty, Options, Weight } from '../../components/ui';
import { fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import { byName } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { Location, Stock } from '../../lib/types';
import type { Place } from './usePlace';

const MOST_CHIPS = 12;

/** What is in the place now, all of it or one area. */
export function PlaceContents({ loc, place, areas, onDialog }: { loc: Location; place: Place; areas: Location[]; onDialog: (d: StockDialog) => void }) {
  const { locations } = useSession();
  const { area, shownStock } = place;
  const areaLoc = area ? locations.find((l) => l.id === area) : undefined;
  return (
    <>
      <h2>מה יש כאן{areaLoc && <> · {areaLoc.name}</>} {(place.part || area) && <button className="link" onClick={place.showAll}>(הכל)</button>}</h2>
      <AreaFilter loc={loc} place={place} areas={areas} />
      {place.isLoaded && shownStock.length === 0 && <Empty>{area ? 'ריק באזור הזה.' : 'ריק.'}</Empty>}
      {shownStock.length > 0 && <StockTable loc={loc} place={place} showArea={areas.length > 0 && !area} onDialog={onDialog} />}
    </>
  );
}

function AreaFilter({ loc, place: { area, setArea }, areas }: { loc: Location; place: Place; areas: Location[] }) {
  if (areas.length === 0) return null;
  // many areas (a wall of drawers) are a short list instead of a wall of buttons (issue 78)
  if (areas.length > MOST_CHIPS) {
    return (
      <select className="area-select" value={area ?? ''} onChange={(e) => setArea(e.target.value ? Number(e.target.value) : null)} aria-label={`אזור בתוך ${loc.name}`}>
        <option value="">כל האזורים ({areas.length})</option>
        <Options of={[...areas].sort(byName)} />
      </select>
    );
  }
  return (
    <div className="chips">
      {areas.map((l) => (
        <button key={l.id} className={'chip' + (area === l.id ? ' on' : '')} onClick={() => setArea(area === l.id ? null : l.id)}>{l.name}</button>
      ))}
    </div>
  );
}

function StockTable({ loc, place, showArea, onDialog }: { loc: Location; place: Place; showArea: boolean; onDialog: (d: StockDialog) => void }) {
  const { locations, can } = useSession();
  const areaOf = (s: Stock) => (s.location_id === loc.id ? undefined : locations.find((l) => l.id === s.location_id));
  return (
    <div className="table-scroll">
      <table className="parts compact">
        <thead><tr><th>חלק</th><th>כמות</th>{showArea && <th>איפה בפנים</th>}<th>מצב</th><th className="hide-sm">שייך ל</th><th></th></tr></thead>
        <tbody>
          {place.shownStock.map((s) => {
            const at = areaOf(s);
            return (
              <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link>{s.notes && <div className="muted">{s.notes}</div>}</td>
                <td className="qty">{fmtQty(s.quantity)}<Weight quantity={s.quantity} unitWeight={s.unit_weight_g} /></td>
                {showArea && <td data-label="איפה">{at ? <button className="link" onClick={() => place.setArea(at.id)}>{at.name}</button> : '—'}</td>}
                <td><Badge color={s.state_color}>{s.state_name}</Badge></td>
                <td className="hide-sm">{s.is_away ? placeName(s.home_location_id, s.home_name ?? '') : s.home_location_id ? 'כאן' : '—'}</td>
                <td className="row-actions">
                  {can('inventory.move') && <button onClick={() => onDialog({ kind: 'move', stock: s })}>הזזה</button>}
                  {can('inventory.adjust') && <button onClick={() => onDialog({ kind: 'count', stock: s })}>ספירה</button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
