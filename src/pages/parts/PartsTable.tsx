import { Link, useNavigate } from 'react-router-dom';
import { Weight } from '../../components/ui';
import { fmtQty, isDue } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import { whereToLook } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { ItemSummary, Location } from '../../lib/types';
import { inUse } from './partStatus';

const PHOTO_BESIDE_FROM = 900;   // px: on a narrower screen there is no photo beside the list

/** Where a part is, by the permanent places when it is in any. */
function whereIs(locations: Location[], part: ItemSummary): string {
  const places = whereToLook(part);   // of a part that ran out: its home
  const at = locations.filter((l) => places.includes(l.id));
  const stored = at.filter((l) => l.kind === 'storage');
  return (stored.length ? stored : at).map((l) => placeName(l)).join(', ');
}

export function PartsTable({ parts, selectedId, onSelect }: { parts: ItemSummary[]; selectedId?: number; onSelect: (part: ItemSummary) => void }) {
  const nav = useNavigate();
  const open = (part: ItemSummary) => (window.innerWidth < PHOTO_BESIDE_FROM ? nav(`/item/${part.id}`) : onSelect(part));
  return (
    <table className="parts">
      <thead>
        <tr><th>חלק</th><th>זמין</th><th>בשימוש</th><th className="hide-sm">תקול</th><th className="hide-sm">מקום</th></tr>
      </thead>
      <tbody>{parts.map((p) => <PartRow key={p.id} part={p} isSelected={p.id === selectedId} onClick={() => open(p)} />)}</tbody>
    </table>
  );
}

function PartRow({ part, isSelected, onClick }: { part: ItemSummary; isSelected: boolean; onClick: () => void }) {
  const { locations } = useSession();
  return (
    <tr className={isSelected ? 'sel' : ''} onClick={onClick}>
      <td>
        <Link to={`/item/${part.id}`} onClick={(e) => e.stopPropagation()}>{part.name}</Link>
        {!part.active && <span className="muted"> (לא פעיל)</span>}
        {part.active && isDue(part.next_count_due) && <span className="warn"> · צריך ספירה</span>}
        {part.has_overdue && <span className="warn" title="משהו לא חזר בזמן"> ⏰</span>}
      </td>
      <td>{fmtQty(part.available)}<Weight quantity={part.available} unitWeight={part.unit_weight_g} /></td>
      <td>
        {inUse(part) > 0 && fmtQty(inUse(part))}
        <Weight quantity={inUse(part)} unitWeight={part.unit_weight_g} />
        {Number(part.away_competition) > 0 && <div className="muted packed-note">{fmtQty(part.away_competition)} בארגזים</div>}
      </td>
      <td className="hide-sm">{Number(part.not_usable) ? <span className="bad">{fmtQty(part.not_usable)}</span> : ''}</td>
      <td className="hide-sm nowrap">{whereIs(locations, part)}</td>
    </tr>
  );
}
