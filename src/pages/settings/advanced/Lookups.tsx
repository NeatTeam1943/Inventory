import { ErrorBox } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useSession } from '../../../lib/session';
import type { ItemType, State } from '../../../lib/types';
import { useAction } from '../../../lib/useAction';
import { Cell, EditableTable, NameCell, SortCell, TickCell, type RowProps } from './EditableTable';

const hasName = ({ name }: { name?: string }) => Boolean(name);

/** The states and the types of parts. */
export function Lookups() {
  const { states, itemTypes, reloadLookups } = useSession();
  const { busy, error, run } = useAction();
  return (
    <>
      <ErrorBox error={error} />
      <h2 data-tour="states">מצבים</h2>
      <EditableTable<State> heads={['שם', 'נחשב תקין', 'ברירת מחדל', 'צבע', 'פעיל', 'סדר']} rows={states} Cells={StateCells}
        blank={{ name: '', counts_as_usable: false, is_default: false, color: '#9e9e9e', active: true, sort: states.length + 1 }}
        isReady={hasName} busy={busy} onSave={(s) => run(() => api.saveState(s), reloadLookups)} />
      <h2>סוגי חלקים</h2>
      <p className="muted">"רק הזזה": חברי צוות לא משנים כמות ידנית, רק מזיזים. הוספה והורדה רק למי שעורך את החלק.</p>
      <EditableTable<ItemType> heads={['שם', 'כמות', 'פעיל', 'סדר']} rows={itemTypes} Cells={TypeCells}
        blank={{ name: '', quantity_mode: 'free_edit', active: true, sort: itemTypes.length + 1 }}
        isReady={hasName} busy={busy} onSave={(t) => run(() => api.saveItemType(t), reloadLookups)} />
    </>
  );
}

function StateCells({ draft, set, isNew }: RowProps<State>) {
  return (
    <>
      <NameCell value={draft.name} placeholder={isNew ? 'מצב חדש…' : ''} onChange={(v) => set('name', v)} />
      <TickCell label="נחשב תקין" value={draft.counts_as_usable} onChange={(v) => set('counts_as_usable', v)} />
      <TickCell label="ברירת מחדל" type="radio" value={draft.is_default} onChange={(v) => set('is_default', v)} />
      <Cell label="צבע"><input type="color" value={draft.color} onChange={(e) => set('color', e.target.value)} /></Cell>
      <TickCell label="פעיל" value={draft.active} onChange={(v) => set('active', v)} />
      <SortCell value={draft.sort} onChange={(v) => set('sort', v)} />
    </>
  );
}

function TypeCells({ draft, set, isNew }: RowProps<ItemType>) {
  return (
    <>
      <NameCell value={draft.name} placeholder={isNew ? 'סוג חדש…' : ''} onChange={(v) => set('name', v)} />
      <Cell label="כמות">
        <select value={draft.quantity_mode} onChange={(e) => set('quantity_mode', e.target.value as ItemType['quantity_mode'])}>
          <option value="free_edit">עריכה חופשית</option>
          <option value="move_only">רק הזזה</option>
        </select>
      </Cell>
      <TickCell label="פעיל" value={draft.active} onChange={(v) => set('active', v)} />
      <SortCell value={draft.sort} onChange={(v) => set('sort', v)} />
    </>
  );
}
