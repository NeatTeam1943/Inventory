import { Fragment, type ReactNode } from 'react';
import { fmtQty } from '../../lib/format';
import { leftBehind, toPack, toTeam, type Round } from '../../lib/packing';
import { placeName } from '../../lib/placeNames';
import { useSession } from '../../lib/session';
import type { Borrowed, Loan, PackingItem } from '../../lib/types';

/** What every line of the list needs. An action that is missing is one this person can't do now. */
export interface ChecklistProps {
  round: Round;
  busy: boolean;
  editable: boolean;
  loans: Loan[];
  borrowed: Borrowed[];
  /** by part: the line that shows what we took of it from other teams */
  firstLine: Map<number, number>;
  onCheck: (i: PackingItem, on: boolean) => void;
  onEdit: (i: PackingItem) => void;
  onLend?: (i: PackingItem) => void;
  onReturnLoan?: (l: Loan) => void;
  onGiveBack?: (b: Borrowed) => void;
}

/** The lines of one box. A line splits: what we have here, then a row per team that holds some of it. */
export function Checklist({ lines, ...props }: ChecklistProps & { lines: PackingItem[] }) {
  const { loans, borrowed, firstLine, busy, onReturnLoan, onGiveBack } = props;
  return (
    <ul className="checklist">
      {lines.map((i) => {
        const left = toPack(i);
        const lent = loans.filter((l) => l.packing_item_id === i.id && l.item_id === i.item_id);
        const taken = firstLine.get(i.item_id) === i.id ? borrowed.filter((b) => b.item_id === i.item_id) : [];
        return (
          <Fragment key={i.id}>
            {left > 0 && <OpenLine line={i} left={left} {...props} />}
            {left <= 0 && leftBehind(i) > 0 && <SkippedLine line={i} {...props} />}
            {i.lost > 0 && <TeamLine name={i.item_name} quantity={i.lost} tagClass="team-tag give-back" tag="אבד" />}
            {lent.map((l) => (
              <TeamLine key={`l${l.id}`} name={i.item_name} quantity={l.quantity} tagClass="team-tag" tag={`מושאל ${toTeam(l.borrower)}`}
                button="הוחזר" busy={busy} onReturn={onReturnLoan && (() => onReturnLoan(l))} />
            ))}
            {taken.map((b) => (
              <TeamLine key={`b${b.id}`} name={b.item_name} quantity={b.quantity} tagClass="team-tag give-back" tag={`להחזיר ${toTeam(b.lender)}`}
                button="החזרנו" busy={busy} onReturn={onGiveBack && (() => onGiveBack(b))} />
            ))}
          </Fragment>
        );
      })}
    </ul>
  );
}

const Name = ({ line, quantity }: { line: PackingItem; quantity: number }) => (
  <>
    {line.cell && <span className="cell">{line.cell}</span>}
    <span>{line.item_name}</span> <strong>× {fmtQty(quantity)}</strong>
  </>
);

const LinkButton = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <button className="link" disabled={disabled} onClick={onClick}>{children}</button>
);

function OpenLine({ line, left, round, busy, editable, onCheck, onEdit, onLend }: ChecklistProps & { line: PackingItem; left: number }) {
  const { can } = useSession();
  return (
    <li className={line.checked ? 'done' : ''}>
      <label className="check">
        {!round.isTemplate && (
          <input type="checkbox" checked={line.checked} disabled={round.isLocked || busy || !can('inventory.move')} onChange={(e) => onCheck(line, e.target.checked)} />
        )}
        <Name line={line} quantity={left} />
        {line.source_location_id && <span className="muted">{round.sendsHome ? 'ל' : 'מ'}-{placeName(line.source_location_id)}</span>}
        {leftBehind(line) > 0 && <span className="team-tag give-back">{fmtQty(leftBehind(line))} לא נלקחו</span>}
      </label>
      {onLend && <LinkButton onClick={() => onLend(line)}>השאלה</LinkButton>}
      {editable && !line.checked && <LinkButton onClick={() => onEdit(line)}>עריכה</LinkButton>}
    </li>
  );
}

/** Nothing of this line goes with us. While packing it can still be ticked after all. */
function SkippedLine({ line, round, busy, editable, onCheck, onEdit }: ChecklistProps & { line: PackingItem }) {
  const { can } = useSession();
  const packing = round.isPackingOut;
  return (
    <li className="skipped">
      <label className="check">
        {packing && <input type="checkbox" checked={false} disabled={busy || !can('inventory.move')} onChange={() => onCheck(line, true)} />}
        <Name line={line} quantity={leftBehind(line)} />
        <span className="team-tag give-back">{packing ? 'לא לוקחים' : 'לא נלקח'}</span>
      </label>
      {editable && packing && <LinkButton onClick={() => onEdit(line)}>עריכה</LinkButton>}
    </li>
  );
}

/** Units that are not with us: another team holds them, or they got lost. Also what we took from a team. */
function TeamLine({ name, quantity, tag, tagClass, button, busy, onReturn }: {
  name: string; quantity: number; tag: string; tagClass: string; button?: string; busy?: boolean; onReturn?: () => void;
}) {
  return (
    <li className="with-team">
      <span className="check"><span>{name}</span> <strong>× {fmtQty(quantity)}</strong> <span className={tagClass}>{tag}</span></span>
      {onReturn && <LinkButton disabled={busy} onClick={onReturn}>{button}</LinkButton>}
    </li>
  );
}
