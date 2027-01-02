import { ErrorBox } from '../../../components/ui';
import { api } from '../../../lib/api';
import { useSession } from '../../../lib/session';
import type { Team } from '../../../lib/types';
import { useAction } from '../../../lib/useAction';
import { Cell, EditableTable, NameCell, SortCell, TickCell, type RowProps } from './EditableTable';

export function Teams() {
  const { teams, reloadLookups } = useSession();
  const { busy, error, run } = useAction();
  return (
    <>
      <h2>צוותים</h2>
      <ErrorBox error={error} />
      <EditableTable<Team> heads={['מזהה', 'שם', 'סוג', 'פעיל', 'סדר']} rows={teams} Cells={TeamCells}
        blank={{ id: '', name: '', kind: 'team', active: true, sort: teams.length + 1 }}
        isReady={(t) => Boolean(t.name && t.id)} busy={busy} onSave={(t) => run(() => api.saveTeam(t), reloadLookups)} />
    </>
  );
}

function TeamCells({ draft, set, isNew }: RowProps<Team>) {
  return (
    <>
      <Cell label="מזהה">{isNew ? <input dir="ltr" placeholder="english_id" value={draft.id} onChange={(e) => set('id', e.target.value)} /> : <code>{draft.id}</code>}</Cell>
      <NameCell value={draft.name} placeholder={isNew ? 'צוות חדש…' : ''} onChange={(v) => set('name', v)} />
      <Cell label="סוג">
        <select value={draft.kind} onChange={(e) => set('kind', e.target.value as Team['kind'])}>
          <option value="team">צוות</option><option value="subteam">תת-צוות</option>
        </select>
      </Cell>
      <TickCell label="פעיל" value={draft.active} onChange={(v) => set('active', v)} />
      <SortCell value={draft.sort} onChange={(v) => set('sort', v)} />
    </>
  );
}
