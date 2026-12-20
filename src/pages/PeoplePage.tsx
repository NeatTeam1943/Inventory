import { useState } from 'react';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { positionLabel, statusLabel } from '../lib/labels';
import type { Person, Position } from '../lib/types';
import { Badge, Empty, ErrorBox, Field, useAction } from '../components/ui';

const POSITIONS: Position[] = ['member', 'team_lead', 'captain', 'mentor'];

// First screen for someone signed in without a profile.
export function JoinForm({ rejected }: { rejected: boolean }) {
  const { session, reloadMe, signOut } = useSession();
  const teams = useLoad(() => api.teams(), []).data ?? [];
  const a = useAction();
  const [name, setName] = useState<string>((session?.user.user_metadata?.full_name as string) ?? '');
  const [team, setTeam] = useState('');
  const [note, setNote] = useState('');
  const teamList = teams.filter((t) => t.active);
  return (
    <div className="center" style={{ textAlign: 'start' }}>
      <h1>הצטרפות ל-TeaMlay</h1>
      {rejected && <p className="warn">הבקשה הקודמת נדחתה. אפשר לשלוח שוב.</p>}
      <p className="muted">מנטור/ית יאשר/תאשר את הבקשה.</p>
      <ErrorBox error={a.error} />
      <Field label="שם מלא"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      {teamList.length > 0 && (
        <Field label="צוות">
          <select value={team} onChange={(e) => setTeam(e.target.value)}>
            <option value="">—</option>
            {teamList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
      )}
      <Field label="הערה (לא חובה)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="actions">
        <button className="primary" disabled={a.busy || name.trim().length < 2}
          onClick={() => a.run(() => api.requestJoin(name.trim(), team || null, note.trim() || null), reloadMe)}>שליחת בקשה</button>
        <button className="link" onClick={signOut}>יציאה</button>
      </div>
    </div>
  );
}

export function PeoplePage() {
  const { can, teams, me } = useSession();
  const { data, error, reload } = useLoad(() => api.people(), []);
  const a = useAction();
  const [q, setQ] = useState('');
  if (!can('users.approve') && !can('users.edit_membership')) return <div className="pad">אין הרשאה לדף הזה.</div>;
  const people = data ?? [];
  const pending = people.filter((p) => p.status === 'pending');
  const invited = people.filter((p) => p.invited && p.status === 'active');
  const shown = people.filter((p) => p.status !== 'pending' && p.status !== 'rejected'
    && (!q || p.full_name.includes(q) || (p.email ?? '').toLowerCase().includes(q.toLowerCase())));
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? '';
  return (
    <div className="page">
      <h1>אנשים</h1>
      <ErrorBox error={error ?? a.error} />

      {can('users.approve') && (
        <>
          <h2>בקשות הצטרפות</h2>
          {pending.length === 0 ? <Empty>אין בקשות.</Empty> : pending.map((p) =>
            <Request key={p.id} p={p} invited={invited} onDone={reload} run={a.run} busy={a.busy} canMentor={can('users.grant_permissions')} />)}
        </>
      )}

      {can('users.edit_membership') && <Invite onDone={reload} run={a.run} busy={a.busy} canMentor={can('users.grant_permissions')} />}

      <h2>כולם ({shown.length})</h2>
      <input className="search" placeholder="חיפוש שם או מייל…" value={q} onChange={(e) => setQ(e.target.value)} />
      <table className="parts plain stack people">
        <thead><tr><th>שם</th><th>מייל</th><th>צוות</th><th>תפקיד</th><th>מנהל/ת</th><th>סטטוס</th><th></th></tr></thead>
        <tbody>
          {shown.map((p) => can('users.edit_membership')
            ? <PersonRow key={p.id} p={p} self={p.id === me?.id} isAdmin={Boolean(me?.is_admin)} run={a.run} busy={a.busy} onDone={reload} />
            : (
              <tr key={p.id}>
                <td>{p.full_name}</td><td data-label="מייל">{p.email}</td><td data-label="צוות">{teamName(p.team)}</td>
                <td data-label="תפקיד">{p.position && positionLabel[p.position]}</td><td data-label="מנהל/ת">{p.is_admin ? '✓' : ''}</td><td data-label="סטטוס">{statusLabel[p.status]}</td><td />
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

type Run = (fn: () => Promise<unknown>, after?: () => void) => Promise<void>;

function Request({ p, invited, onDone, run, busy, canMentor }: { p: Person; invited: Person[]; onDone: () => void; run: Run; busy: boolean; canMentor: boolean }) {
  const { teams } = useSession();
  const [team, setTeam] = useState(p.requested_team ?? '');
  const [pos, setPos] = useState<Position>('member');
  const [link, setLink] = useState('');
  return (
    <div className="card">
      <strong>{p.full_name}</strong> <span className="muted">{p.email}</span>
      {p.join_note && <div className="note">{p.join_note}</div>}
      <div className="inline" style={{ marginTop: '.5rem', flexWrap: 'wrap' }}>
        {invited.length > 0 && (
          <select value={link} onChange={(e) => setLink(e.target.value)} title="אם האדם כבר נוסף מראש">
            <option value="">משתמש חדש</option>
            {invited.map((i) => <option key={i.id} value={i.id}>זה/זו {i.full_name}</option>)}
          </select>
        )}
        {!link && (
          <>
            <select value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="">בלי צוות</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select value={pos} onChange={(e) => setPos(e.target.value as Position)}>
              {POSITIONS.filter((x) => canMentor || x !== 'mentor').map((x) => <option key={x} value={x}>{positionLabel[x]}</option>)}
            </select>
          </>
        )}
        <button className="primary" disabled={busy} onClick={() => run(() => api.decideUser(p.id, true, team || null, pos, link || null), onDone)}>אישור</button>
        <button className="danger" disabled={busy} onClick={() => run(() => api.decideUser(p.id, false, null, 'member', null), onDone)}>דחייה</button>
      </div>
    </div>
  );
}

function Invite({ onDone, run, busy, canMentor }: { onDone: () => void; run: Run; busy: boolean; canMentor: boolean }) {
  const { teams } = useSession();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [team, setTeam] = useState('');
  const [pos, setPos] = useState<Position>('member');
  if (!open) return <div className="actions"><button onClick={() => setOpen(true)}>+ הוספת אדם מראש</button></div>;
  return (
    <div className="card">
      <p className="muted">כשהאדם ייכנס עם חשבון Google במייל הזה, הוא נכנס ישר עם הצוות והתפקיד.</p>
      <div className="inline" style={{ flexWrap: 'wrap' }}>
        <input placeholder="שם מלא" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="מייל Google" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="">בלי צוות</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={pos} onChange={(e) => setPos(e.target.value as Position)}>
          {POSITIONS.filter((x) => canMentor || x !== 'mentor').map((x) => <option key={x} value={x}>{positionLabel[x]}</option>)}
        </select>
        <button className="primary" disabled={busy || name.trim().length < 2 || !email.includes('@')}
          onClick={() => run(() => api.inviteUser(name.trim(), email.trim(), team || null, pos), () => { setName(''); setEmail(''); setOpen(false); onDone(); })}>הוספה</button>
      </div>
    </div>
  );
}

function PersonRow({ p, self, isAdmin, run, busy, onDone }: { p: Person; self: boolean; isAdmin: boolean; run: Run; busy: boolean; onDone: () => void }) {
  const { teams } = useSession();
  const [v, setV] = useState(p);
  const dirty = JSON.stringify(v) !== JSON.stringify(p);
  return (
    <tr>
      <td data-label=""><input value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} />{p.invited && <Badge>עוד לא נכנס/ה</Badge>}</td>
      <td data-label="מייל" className="muted" dir="ltr">{p.email}</td>
      <td data-label="צוות">
        <select value={v.team ?? ''} onChange={(e) => setV({ ...v, team: e.target.value || null })}>
          <option value="">—</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </td>
      <td data-label="תפקיד">
        <select value={v.position ?? 'member'} onChange={(e) => setV({ ...v, position: e.target.value as Position })}>
          {POSITIONS.map((x) => <option key={x} value={x}>{positionLabel[x]}</option>)}
        </select>
      </td>
      <td data-label="מנהל/ת"><input type="checkbox" checked={v.is_admin} disabled={!isAdmin || self} onChange={(e) => setV({ ...v, is_admin: e.target.checked })} /></td>
      <td data-label="סטטוס">
        <select value={v.status} disabled={self} onChange={(e) => setV({ ...v, status: e.target.value as Person['status'] })}>
          <option value="active">{statusLabel.active}</option>
          <option value="archived">{statusLabel.archived}</option>
        </select>
      </td>
      <td data-label=""><button disabled={busy || !dirty} onClick={() => run(() => api.saveUser(v), onDone)}>שמירה</button></td>
    </tr>
  );
}
