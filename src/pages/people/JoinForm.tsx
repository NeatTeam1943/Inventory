import { useState } from 'react';
import { ErrorBox, Field } from '../../components/ui';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import { TeamSelect } from './selects';

// First screen for someone signed in without a profile.
export function JoinForm({ rejected }: { rejected: boolean }) {
  const { session, reloadMe, signOut } = useSession();
  const teams = (useLoad(() => api.teams(), []).data ?? []).filter((t) => t.active);
  const { busy, error, run } = useAction();
  const [name, setName] = useState<string>((session?.user.user_metadata?.full_name as string) ?? '');
  const [team, setTeam] = useState('');
  return (
    <div className="center" style={{ textAlign: 'start' }}>
      <h1>הצטרפות ל-TeaMlay</h1>
      {rejected && <p className="warn">הבקשה הקודמת נדחתה. אפשר לשלוח שוב.</p>}
      <p className="muted">מנטור/ית יאשר/תאשר את הבקשה.</p>
      <ErrorBox error={error} />
      <Field label="שם מלא"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      {teams.length > 0 && <Field label="צוות"><TeamSelect teams={teams} none="—" value={team} onChange={setTeam} /></Field>}
      <div className="actions">
        <button className="primary" disabled={busy || name.trim().length < 2}
          onClick={() => run(() => api.requestJoin(name.trim(), team || null), reloadMe)}>שליחת בקשה</button>
        <button className="link" onClick={signOut}>יציאה</button>
      </div>
    </div>
  );
}
