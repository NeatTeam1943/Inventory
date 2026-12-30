import { useState } from 'react';
import { TeamSelect } from '../../components/TeamSelect';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Position } from '../../lib/types';
import type { Action } from '../../lib/useAction';
import { PositionSelect, positionsToGive } from './PositionSelect';

/** Adding someone ahead of time, so they get in without waiting for approval. */
export function Invite({ action, onDone }: { action: Action; onDone: () => void }) {
  const { teams, can } = useSession();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [team, setTeam] = useState('');
  const [position, setPosition] = useState<Position>('member');
  if (!open) return <div className="actions"><button data-tour="invite" onClick={() => setOpen(true)}>+ הוספת אדם מראש</button></div>;

  const invite = () => action.run(() => api.inviteUser(name.trim(), email.trim(), team || null, position),
    () => { setName(''); setEmail(''); setOpen(false); onDone(); });
  return (
    <div className="card">
      <p className="muted">כשהאדם ייכנס עם חשבון Google במייל הזה, הוא נכנס ישר עם הצוות והתפקיד.</p>
      <div className="inline" style={{ flexWrap: 'wrap' }}>
        <input placeholder="שם מלא" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="מייל Google" dir="ltr" data-private value={email} onChange={(e) => setEmail(e.target.value)} />
        <TeamSelect teams={teams} none="בלי צוות" value={team} onChange={setTeam} />
        <PositionSelect positions={positionsToGive(can)} value={position} onChange={setPosition} />
        <button className="primary" disabled={action.busy || name.trim().length < 2 || !email.includes('@')} onClick={invite}>הוספה</button>
      </div>
    </div>
  );
}
