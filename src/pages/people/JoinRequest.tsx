import { useState } from 'react';
import { TeamSelect } from '../../components/TeamSelect';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Person, Position } from '../../lib/types';
import type { Action } from '../../lib/useAction';
import { PositionSelect, positionsToGive } from './PositionSelect';

/** Someone who asked to join: approve as a new person, or as someone who was added ahead of time. */
export function JoinRequest({ person, invited, action, onDone }: { person: Person; invited: Person[]; action: Action; onDone: () => void }) {
  const { teams, can } = useSession();
  const [team, setTeam] = useState(person.requested_team ?? '');
  const [position, setPosition] = useState<Position>('member');
  const [sameAs, setSameAs] = useState('');
  const { busy, run } = action;
  const approve = () => run(() => api.decideUser(person.id, true, team || null, position, sameAs || null), onDone);
  const reject = () => run(() => api.decideUser(person.id, false, null, 'member', null), onDone);
  return (
    <div className="card">
      <strong>{person.full_name}</strong> <span className="muted" data-private>{person.email}</span>
      <div className="inline" style={{ marginTop: '.5rem', flexWrap: 'wrap' }}>
        {invited.length > 0 && (
          <select value={sameAs} onChange={(e) => setSameAs(e.target.value)} title="אם האדם כבר נוסף מראש">
            <option value="">משתמש חדש</option>
            {invited.map((i) => <option key={i.id} value={i.id}>זה/זו {i.full_name}</option>)}
          </select>
        )}
        {!sameAs && (
          <>
            <TeamSelect teams={teams} none="בלי צוות" value={team} onChange={setTeam} />
            <PositionSelect positions={positionsToGive(can)} value={position} onChange={setPosition} />
          </>
        )}
        <button className="primary" disabled={busy} onClick={approve}>אישור</button>
        <button className="danger" disabled={busy} onClick={reject}>דחייה</button>
      </div>
    </div>
  );
}
