import { fmtDateTime, fmtQty } from '../../lib/format';
import type { Loss } from '../../lib/types';

/** What got lost on this trip, and what was found since. */
export function LostParts({ losses, busy, onNew, onFound }: { losses: Loss[]; busy: boolean; onNew?: () => void; onFound?: (l: Loss) => void }) {
  if (!onNew && losses.length === 0) return null;
  return (
    <>
      <h2>חלקים שאבדו</h2>
      {onNew && <button onClick={onNew}>+ איבדנו חלק</button>}
      {losses.length > 0 && (
        <div className="table-scroll">
          <table className="parts">
            <tbody>
              {losses.map((l) => (
                <tr key={l.id}>
                  <td>{l.item_name}{l.note && <div className="muted">{l.note}</div>}</td>
                  <td>{fmtQty(l.quantity)}</td>
                  <td>{l.found_at ? <span className="muted">נמצא {fmtDateTime(l.found_at)}</span>
                    : onFound && <button disabled={busy} onClick={() => onFound(l)}>נמצא</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
