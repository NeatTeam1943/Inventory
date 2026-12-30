import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { fmtDate, fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import { useSession } from '../../lib/session';
import type { Stock } from '../../lib/types';
import type { Action } from '../../lib/useAction';

/** Parts whose home is this place, while they are somewhere else. */
export function MissingTable({ rows, action, onReturned }: { rows: Stock[]; action: Action; onReturned: () => void }) {
  const { can } = useSession();
  return (
    <>
      <h2>שייך לכאן אבל לא כאן</h2>
      <div className="table-scroll">
        <table className="parts compact">
          <thead><tr><th>חלק</th><th>כמות</th><th>איפה</th><th>חוזר עד</th><th></th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link></td>
                <td className="qty">{fmtQty(s.quantity)}</td>
                <td data-label="איפה"><Link to={`/location/${s.location_id}`}>{placeName(s.location_id, s.location_name)}</Link></td>
                <td data-label={s.expected_return_at ? 'חוזר עד' : ''}>{fmtDate(s.expected_return_at)}</td>
                <td className="row-actions">{can('inventory.move') && <button onClick={() => action.run(() => api.returnHome(s.id), onReturned)}>החזרה</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
