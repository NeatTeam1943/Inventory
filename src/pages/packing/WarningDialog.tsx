import { ActionModal } from '../../components/ui';
import { fmtQty } from '../../lib/format';
import { toPack } from '../../lib/packing';
import type { Warning } from './useWarnedChecks';

export function WarningDialog({ title, items, boxes = [], notes, ok, go, mayBeLost, onLost, onClose, onDone }: Warning & {
  onLost?: () => void; onClose: () => void; onDone: () => void;
}) {
  return (
    <ActionModal title={title} button={ok} onSave={go} onSaved={() => { onDone(); onClose(); }} onClose={onClose}
      more={({ busy }) => (
        <>
          {mayBeLost && onLost && <button disabled={busy} onClick={onLost}>משהו אבד…</button>}
          <button disabled={busy} onClick={onClose}>ביטול</button>
        </>
      )}>
      {items.length > 0 && (
        <>
          <p>לא מסומנים ({items.length}):</p>
          <ul className="not-ticked">{items.map((i) => <li key={i.id}><bdi>{i.item_name}</bdi> <strong>× {fmtQty(toPack(i))}</strong></li>)}</ul>
        </>
      )}
      {boxes.length > 0 && <p>ארגזים שלא סומנו: {boxes.map((c) => c.name).join(', ')}</p>}
      {notes.map((n) => <p key={n}>{n}</p>)}
    </ActionModal>
  );
}
