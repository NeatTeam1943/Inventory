import { Link } from 'react-router-dom';
import { Badge, Weight } from '../../components/ui';
import { fmtDate, fmtQty } from '../../lib/format';
import { kindLabel } from '../../lib/labels';
import { placeName } from '../../lib/placeNames';
import { useSession } from '../../lib/session';
import type { Stock } from '../../lib/types';

/** Some units of the part, in one place and one state. */
export function StockRow({ stock: s, busy, mayUpdate, onShow, onReturn, onMove, onUpdate }: {
  stock: Stock; busy: boolean; mayUpdate: boolean;
  onShow: () => void; onReturn: () => void; onMove: () => void; onUpdate: () => void;
}) {
  const { can } = useSession();
  const mayMove = can('inventory.move');
  return (
    <div className={'stock-row' + (s.is_away ? ' away' : '') + (s.is_overdue ? ' overdue' : '')}>
      <div className="stock-main" onClick={onShow}>
        <strong className="qty">{fmtQty(s.quantity)}<Weight quantity={s.quantity} unitWeight={s.unit_weight_g} /></strong>
        <div>
          <div>
            <Link to={`/location/${s.location_id}`} onClick={(e) => e.stopPropagation()}>{placeName(s.location_id, s.location_name)}</Link>
            <span className="muted"> ({kindLabel[s.location_kind]})</span>
            {' '}<Badge color={s.state_color}>{s.state_name}</Badge>
          </div>
          {s.is_away && <AwayNote stock={s} />}
          {!s.home_location_id && <div className="muted">בלי בית קבוע</div>}
          {s.notes && <div className="note">{s.notes}</div>}
        </div>
      </div>
      <div className="row-actions">
        {mayMove && s.is_away && <button onClick={onReturn} disabled={busy}>החזרה ל{placeName(s.home_location_id)}</button>}
        {mayMove && <button onClick={onMove}>{s.is_away ? 'הזזה למקום אחר' : 'הזזה'}</button>}
        {mayUpdate && <button data-tour="update" aria-haspopup="dialog" onClick={onUpdate}>עדכון…</button>}
      </div>
    </div>
  );
}

function AwayNote({ stock: s }: { stock: Stock }) {
  return (
    <div className="muted">
      שייך ל{placeName(s.home_location_id)} · לא בבית מאז {fmtDate(s.away_since)}
      {s.expected_return_at && <> · חוזר עד {fmtDate(s.expected_return_at)}</>}
      {s.away_reason && <> · סיבה: <bdi>{s.away_reason}</bdi></>}
      {s.is_overdue && <strong className="bad"> · באיחור</strong>}
    </div>
  );
}
