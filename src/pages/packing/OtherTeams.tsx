import { fmtDateTime, fmtQty } from '../../lib/format';
import { teamName, type Round } from '../../lib/packing';
import { useSession } from '../../lib/session';
import type { Borrowed, Loan } from '../../lib/types';

/** What we lent to other teams during an event, and what we took from them. */
export function OtherTeams({ round, loans, borrowed, busy, canLend, onNewLoan, onNewBorrow, onReturnLoan, onGiveBack }: {
  round: Round; loans: Loan[]; borrowed: Borrowed[]; busy: boolean; canLend: boolean;
  onNewLoan: () => void; onNewBorrow: () => void; onReturnLoan?: (l: Loan) => void; onGiveBack?: (b: Borrowed) => void;
}) {
  const { can } = useSession();
  return (
    <>
      <h2 data-tour="loans">השאלות לקבוצות אחרות</h2>
      {canLend && <button onClick={onNewLoan}>+ השאלה</button>}
      <TeamTable word="הוחזר" rows={loans} teamOf={(l) => l.borrower} busy={busy} onReturn={onReturnLoan} />
      <h2>לקחנו מקבוצות אחרות</h2>
      <p className="muted">לא נספר במלאי שלנו. נשאר ברשימה עד שמחזירים.</p>
      {can('inventory.pack') && !round.isOver && <button onClick={onNewBorrow}>+ לקחנו</button>}
      <TeamTable word="החזרנו" rows={borrowed} teamOf={(b) => b.lender} noteOf={(b) => b.note} busy={busy} onReturn={onGiveBack} />
    </>
  );
}

/** `word`: on the button that marks a row as returned, and beside the time once it was. */
function TeamTable<T extends Loan | Borrowed>({ word, rows, teamOf, noteOf, busy, onReturn }: {
  word: string; rows: T[]; teamOf: (row: T) => string; noteOf?: (row: T) => string | null; busy: boolean; onReturn?: (row: T) => void;
}) {
  return (
    <div className="table-scroll">
      <table className="parts">
        <tbody>
          {rows.map((row) => {
            const note = noteOf?.(row);
            return (
              <tr key={row.id}>
                <td>{row.item_name}{note && <div className="muted">{note}</div>}</td>
                <td>{fmtQty(row.quantity)}</td>
                <td>{teamName(teamOf(row))}</td>
                <td>{row.returned_at ? <span className="muted">{word} {fmtDateTime(row.returned_at)}</span>
                  : onReturn && <button disabled={busy} onClick={() => onReturn(row)}>{word}</button>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
