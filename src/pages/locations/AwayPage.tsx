import { useState } from 'react';
import { Link } from 'react-router-dom';
import { StockDialogView, type StockDialog } from '../../components/stock';
import { Empty, ErrorBox } from '../../components/ui';
import { api } from '../../lib/api';
import { fmtDate, fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import { useSession } from '../../lib/session';
import type { Stock } from '../../lib/types';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';

const lateFirst = (x: Stock, y: Stock) =>
  Number(y.is_overdue) - Number(x.is_overdue) || (x.away_since ?? '').localeCompare(y.away_since ?? '');

export function AwayPage() {
  const { can } = useSession();
  const away = useLoad(() => api.stock({ away: true }), [], 'away');
  const a = useAction();
  const [dialog, setDialog] = useState<StockDialog | null>(null);
  // one unit goes straight back; more than one asks how many
  const giveBack = (s: Stock) => (Number(s.quantity) > 1 ? setDialog({ kind: 'return', stock: s }) : a.run(() => api.returnHome(s.id), away.reload));
  const rows = [...(away.data ?? [])].sort(lateFirst);
  return (
    <div className="page">
      <h1>מחוץ למקום</h1>
      <p className="muted">כל מה שלא נמצא בבית שלו: על רובוט, בארגז שיצא איתנו או בכל מקום זמני. מה שמאחר מופיע למעלה.</p>
      <ErrorBox error={away.error ?? a.error} />
      {away.data && rows.length === 0 && <Empty>הכל במקום.</Empty>}
      <div className="table-scroll">
        <table className="parts compact">
          <thead><tr><th>חלק</th><th>כמות</th><th>איפה</th><th>שייך ל</th><th className="hide-sm">מאז</th><th>חוזר עד</th><th></th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className={s.is_overdue ? 'overdue' : ''}>
                <td><Link to={`/item/${s.item_id}`}>{s.item_name}</Link>{s.away_reason && <div className="muted">סיבה: <bdi>{s.away_reason}</bdi></div>}</td>
                <td className="qty">{fmtQty(s.quantity)}</td>
                <td data-label="איפה"><Link to={`/location/${s.location_id}`}>{placeName(s.location_id, s.location_name)}</Link></td>
                <td data-label="שייך ל">{placeName(s.home_location_id, s.home_name ?? '')}</td>
                <td className="hide-sm">{fmtDate(s.away_since)}</td>
                <td data-label={s.expected_return_at ? 'חוזר עד' : ''}>{fmtDate(s.expected_return_at)}</td>
                <td className="row-actions">{can('inventory.move') && <button data-tour="return" disabled={a.busy} onClick={() => giveBack(s)}>החזרה</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dialog && <StockDialogView dialog={dialog} onClose={() => setDialog(null)} onDone={away.reload} />}
    </div>
  );
}
