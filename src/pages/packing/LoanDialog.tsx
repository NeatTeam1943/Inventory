import { useState } from 'react';
import { ItemPicker } from '../../components/ItemPicker';
import { ActionModal, Field } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { toPack } from '../../lib/packing';
import { useSession } from '../../lib/session';
import type { PackingItem } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import { HowMany } from './HowMany';

/** Lending to another team: units of one line of the list, or of any part. */
export function LoanDialog({ listId, line, onClose, onDone }: { listId: number; line?: PackingItem; onClose: () => void; onDone: () => void }) {
  const { reloadLookups } = useSession();
  const items = useLoad(() => api.summary(), [], 'summary');
  const [item, setItem] = useState<PickedId>(line?.item_id ?? '');
  const [qty, setQty] = useState('1');
  const [who, setWho] = useState('');
  const [note, setNote] = useState('');
  const [short, setShort] = useState<string | null>(null);   // the system has too few: a warning, not an error
  const save = async () => {
    const force = short !== null;
    try {
      await (line ? api.lendLine(line.id, Number(qty), who, note || null, force) : api.lend(listId, Number(item), Number(qty), who, note || null, force));
    } catch (e) {
      if (!(e instanceof ApiError) || e.detail !== 'lend_short') throw e;
      setShort(e.message);
      return;
    }
    await reloadLookups();
    onDone(); onClose();
  };
  return (
    <ActionModal title="השאלה לקבוצה אחרת" button={short ? 'להשאיל בכל זאת' : 'שמירה'} disabled={!item || !who.trim() || !(Number(qty) > 0)}
      onSave={save} onClose={onClose}>
      <p className="muted">היחידות יוצאות מהארגז (או מהארון) ומופיעות כמושאלות עד שלוחצים "הוחזר".</p>
      {line ? <p><strong>{line.item_name}</strong> <span className="muted">יש בשורה {fmtQty(toPack(line))}</span></p>
        : <ItemPicker label="חלק" items={items.data} error={items.error} value={item} onChange={(v) => { setItem(v); setShort(null); }} />}
      <div className="grid2">
        <HowMany value={qty} onChange={(v) => { setQty(v); setShort(null); }} />
        <Field label="לאיזו קבוצה"><input value={who} onChange={(e) => setWho(e.target.value)} placeholder="מספר קבוצה / שם" /></Field>
      </div>
      <Field label="הערה"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      {short && <p className="leaving">{short} אם החלק אצלכם ביד, אפשר להשאיל בכל זאת.</p>}
    </ActionModal>
  );
}
