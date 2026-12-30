import { useSession } from '../../lib/session';
import { Logo, LogoText, ThemeToggle } from '../brand';
import { InstallButton } from '../Install';

export function Login() {
  const { signIn } = useSession();
  return (
    <div className="login">
      <div className="login-card">
        <Logo size={72} />
        <h1 className="login-title" dir="ltr"><LogoText /></h1>
        <div className="login-he">טימלאי</div>
        <p className="muted">המלאי של Neat Team 1943<br />מה יש, איפה זה, ומה יוצא איתנו.</p>
        <button className="primary big google" onClick={signIn}><GoogleMark />כניסה עם Google</button>
        <div className="login-foot"><InstallButton className="theme-toggle" /><ThemeToggle /></div>
      </div>
    </div>
  );
}

function GoogleMark() {
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#fff" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z"/></svg>;
}
