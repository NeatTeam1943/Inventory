import { useState } from 'react';
import { Check, Empty } from '../../components/ui';
import type { Choice } from './useLabels';

export function LabelPicker({ choices, picked, onPick }: { choices: Choice[]; picked: Set<number>; onPick: (ids: number[], on: boolean) => void }) {
  const [q, setQ] = useState('');
  const shown = choices.filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(shown.map((c) => c.group))];
  return (
    <div className="labels-pick no-print">
      <input className="search" placeholder="חיפוש…" value={q} onChange={(e) => setQ(e.target.value)} />
      {groups.map((group) => {
        const inGroup = shown.filter((c) => c.group === group);
        const allOn = inGroup.every((c) => picked.has(c.id));
        return (
          <fieldset key={group}>
            <legend>{group} <button className="link" onClick={() => onPick(inGroup.map((c) => c.id), !allOn)}>{allOn ? 'בלי אף אחד' : 'הכל'}</button></legend>
            {inGroup.map((c) => <Check key={c.id} checked={picked.has(c.id)} onChange={(on) => onPick([c.id], on)}>{c.name}</Check>)}
          </fieldset>
        );
      })}
      {!shown.length && <Empty>אין מה להציג.</Empty>}
    </div>
  );
}
