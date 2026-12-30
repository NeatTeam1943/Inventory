import { useState } from 'react';
import { ItemPicker } from '../../components/ItemPicker';
import { ActionModal, Field } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { fmtQty } from '../../lib/format';
import { toPack } from '../../lib/packing';
import { useSession } from '../../lib/session';
import type { PackingItem } from '../../lib/types';
import { HowMany } from './HowMany';

/** A part that got lost, picked from what went out with this list. */
export function LostDialog({ lines, line, onClose, onDone }: { lines: PackingItem[]; line?: PackingItem; onClose: () => void; onDone: () => void }) {
  const { reloadLookups } = useSession();
  const [picked, setPicked] = useState<PickedId>(line?.id ?? '');
  const [qty, setQty] = useState('1');
  const [note, setNote] = useState('');
  const [short, setShort] = useState<string | null>(null);   // the system has fewer there: a warning, not an error
  const withUs = lines.filter((i) => toPack(i) > 0);
  const options = withUs.map((i) => ({ id: i.id, name: i.container_name ? `${i.item_name} (${i.container_name})` : i.item_name, sku: null, active: true }));
  const chosen = withUs.find((i) => i.id === picked);
  const amount = Number(qty);
  const save = async () => {
    try { await api.markLost(Number(picked), amount, note || null, short !== null); }
    catch (e) {
      if (!(e instanceof ApiError) || e.detail !== 'lost_short') throw e;
      setShort(e.message);
      return;
    }
    await reloadLookups();
    onDone(); onClose();
  };
  return (
    <ActionModal title="איבדנו חלק" button={short ? 'לסמן בכל זאת' : 'סימון שאבד'} disabled={!chosen || !(amount > 0) || amount > toPack(chosen)} onSave={save} onClose={onClose}>
      <p className="muted">החלק יורד מהמלאי והרשימה מפסיקה לחכות לו. אם הוא יימצא, לוחצים "נמצא" והוא חוזר.</p>
      <ItemPicker label="מה אבד (מתוך מה שיצא איתנו)" items={options} value={picked} onChange={(v) => { setPicked(v); setShort(null); }} />
      <div className="grid2">
        <HowMany value={qty} onChange={(v) => { setQty(v); setShort(null); }} />
        <Field label="מה קרה (לא חובה)"><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="נשאר בפיט, נשבר ונזרק…" /></Field>
      </div>
      {chosen && <p className="muted">יש בשורה {fmtQty(toPack(chosen))}</p>}
      {short && <p className="leaving">{short}</p>}
    </ActionModal>
  );
}
