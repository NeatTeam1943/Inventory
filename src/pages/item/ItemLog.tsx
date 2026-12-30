import { ErrorBox } from '../../components/ui';
import { fmtDateTime, fmtQty } from '../../lib/format';
import { actionLabel } from '../../lib/labels';
import { placeName } from '../../lib/placeNames';
import type { Movement } from '../../lib/types';
import type { Loaded } from '../../lib/useLoad';

/** Every change in the amounts of a part. */
export function ItemLog({ log }: { log: Loaded<Movement[]> }) {
  return (
    <>
      <h2>יומן</h2>
      <ErrorBox error={log.error} />
      <div className="table-scroll">
        <table className="log">
          <thead><tr><th>מתי</th><th>מי</th><th>מה</th><th>כמה</th><th>מאיפה</th><th>לאן</th></tr></thead>
          <tbody>
            {(log.data ?? []).map((m) => (
              <tr key={m.id}>
                <td>{fmtDateTime(m.at)}</td>
                <td>{m.actor_name ?? ''}</td>
                <td>{actionLabel[m.action] ?? m.action}{m.action === 'state_change' && <> ({m.from_state} → {m.to_state})</>}{m.note && <div className="muted">{m.note}</div>}</td>
                <td>{fmtQty(m.quantity)}</td>
                <td>{m.from_location_id ? placeName(m.from_location_id, m.from_code ?? '') : ''}</td>
                <td>{m.to_location_id ? placeName(m.to_location_id, m.to_code ?? '') : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
