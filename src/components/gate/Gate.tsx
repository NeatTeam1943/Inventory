import type { ReactNode } from 'react';
import { useSession } from '../../lib/session';
import { configured } from '../../lib/supabase';
import { JoinForm } from '../../pages/people/JoinForm';
import { Login } from './Login';

/** Lets into the site only someone who signed in and was approved. Everyone else sees what they are missing. */
export function Gate({ children }: { children: ReactNode }) {
  const { session, me, loading, loadError } = useSession();
  if (!configured) return <div className="center"><h1>TeaMlay</h1><p>חסרות הגדרות Supabase (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).</p></div>;
  if (loading) return <div className="center muted">טוען…</div>;
  if (!session) return <Login />;
  if (loadError) return <NoConnection error={loadError} />;
  if (!me || me.status === 'rejected') return <JoinForm rejected={me?.status === 'rejected'} />;
  if (me.status !== 'active') return <NoAccessYet isPending={me.status === 'pending'} />;
  return <>{children}</>;
}

function NoConnection({ error }: { error: string }) {
  const { reloadMe } = useSession();
  return (
    <div className="center">
      <h1>אין חיבור</h1>
      <p className="muted">לא הצלחנו לטעון את החשבון שלך. בדרך כלל זו בעיית אינטרנט.</p>
      <p className="muted" dir="auto"><small>{error}</small></p>
      <button className="primary" onClick={reloadMe}>לנסות שוב</button>
    </div>
  );
}

function NoAccessYet({ isPending }: { isPending: boolean }) {
  const { signOut } = useSession();
  return (
    <div className="center">
      <h1>עוד אין גישה</h1>
      <p>{isPending ? 'הבקשה שלך מחכה לאישור מנטור/ית.' : 'החשבון שלך בארכיון. אפשר לפנות למנטור/ית.'}</p>
      <button className="link" onClick={signOut}>יציאה</button>
    </div>
  );
}
