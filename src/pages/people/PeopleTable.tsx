import { useState } from 'react';
import { TeamSelect } from '../../components/TeamSelect';
import { Badge } from '../../components/ui';
import { api } from '../../lib/api';
import { positionLabel, statusLabel } from '../../lib/labels';
import { useSession } from '../../lib/session';
import { nameOfTeam } from '../../lib/teams';
import type { Person } from '../../lib/types';
import type { Action } from '../../lib/useAction';
import { PositionSelect } from './PositionSelect';

export function PeopleTable({ people, action, onDone }: { people: Person[]; action: Action; onDone: () => void }) {
  const { can } = useSession();
  const [q, setQ] = useState('');
  const shown = people.filter((p) => !q || p.full_name.includes(q) || (p.email ?? '').toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <h2>כולם ({shown.length})</h2>
      <input className="search" placeholder="חיפוש שם או מייל…" value={q} onChange={(e) => setQ(e.target.value)} />
      <table className="parts plain stack people">
        <thead><tr><th>שם</th><th>מייל</th><th>צוות</th><th>תפקיד</th><th>מנהל/ת</th><th>סטטוס</th><th></th></tr></thead>
        <tbody>
          {shown.map((p) => (can('users.edit_membership')
            ? <EditablePerson key={p.id} person={p} action={action} onDone={onDone} />
            : <PersonRow key={p.id} person={p} />))}
        </tbody>
      </table>
    </>
  );
}

function PersonRow({ person: p }: { person: Person }) {
  const { teams } = useSession();
  return (
    <tr>
      <td>{p.full_name}</td>
      <td data-label="מייל" data-private>{p.email}</td>
      <td data-label="צוות">{nameOfTeam(teams, p.team)}</td>
      <td data-label="תפקיד">{p.position && positionLabel[p.position]}</td>
      <td data-label="מנהל/ת">{p.is_admin ? '✓' : ''}</td>
      <td data-label="סטטוס">{statusLabel[p.status]}</td>
      <td />
    </tr>
  );
}

function EditablePerson({ person, action, onDone }: { person: Person; action: Action; onDone: () => void }) {
  const { teams, me } = useSession();
  const [draft, setDraft] = useState(person);
  const change = (part: Partial<Person>) => setDraft({ ...draft, ...part });
  const isChanged = JSON.stringify(draft) !== JSON.stringify(person);
  const isMe = person.id === me?.id;   // nobody locks themselves out
  return (
    <tr>
      <td data-label=""><input value={draft.full_name} onChange={(e) => change({ full_name: e.target.value })} />{person.invited && <Badge>עוד לא נכנס/ה</Badge>}</td>
      <td data-label="מייל" className="muted" dir="ltr" data-private>{person.email}</td>
      <td data-label="צוות"><TeamSelect teams={teams} none="—" value={draft.team ?? ''} onChange={(team) => change({ team: team || null })} /></td>
      <td data-label="תפקיד"><PositionSelect value={draft.position ?? 'member'} onChange={(position) => change({ position })} /></td>
      <td data-label="מנהל/ת"><input type="checkbox" checked={draft.is_admin} disabled={!me?.is_admin || isMe} onChange={(e) => change({ is_admin: e.target.checked })} /></td>
      <td data-label="סטטוס">
        <select value={draft.status} disabled={isMe} onChange={(e) => change({ status: e.target.value as Person['status'] })}>
          <option value="active">{statusLabel.active}</option>
          <option value="archived">{statusLabel.archived}</option>
        </select>
      </td>
      <td data-label=""><button disabled={action.busy || !isChanged} onClick={() => action.run(() => api.saveUser(draft), onDone)}>שמירה</button></td>
    </tr>
  );
}
