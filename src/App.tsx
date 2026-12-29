import { Suspense, useRef, type ReactNode } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { lazyPage } from './lib/lazyPage';
import { configured } from './lib/supabase';
import { SessionProvider, takeReturnTo, useSession } from './lib/session';
import { useSwipeTabs } from './lib/swipeTabs';
import { PartsPage } from './pages/PartsPage';
import { ItemPage } from './pages/ItemPage';
import { ItemEditPage } from './pages/ItemEditPage';
import { AwayPage, LocationPage, LocationsPage } from './pages/LocationsPage';
import { PackingListsPage, PackingPage } from './pages/PackingPages';
import { AdminPage } from './pages/AdminPage';
import { JoinForm, PeoplePage } from './pages/PeoplePage';

import { Icon, Logo, ThemeToggle, Wordmark } from './components/Brand';
import { ErrorBoundary, PageBoundary } from './components/ErrorBoundary';
import { FeedbackButton } from './components/Feedback';
import { InstallBar, InstallButton } from './components/Install';
import { TourButton } from './components/Tour';
import { UpdateBar } from './components/UpdateBar';

// QR code generation and reading only load when someone opens those pages
const LabelsPage = lazyPage(() => import('./pages/LabelsPage').then((m) => ({ default: m.LabelsPage })));

const ScanPage = lazyPage(() => import('./pages/ScanPage').then((m) => ({ default: m.ScanPage })));

const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');

// The page itself; on a phone, swiping it sideways moves between the tabs.
function Main({ tabs, children }: { tabs: string[]; children: ReactNode }) {
  const page = useRef<HTMLElement>(null);
  useSwipeTabs(page, tabs);
  return <main ref={page}>{children}</main>;
}

function Gate() {
  const { session, me, loading, loadError, signIn, signOut, can, reloadMe, swipeTabs } = useSession();
  if (!configured) return <div className="center"><h1>TeaMlay</h1><p>חסרות הגדרות Supabase (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).</p></div>;
  if (loading) return <div className="center muted">טוען…</div>;
  if (!session) {
    return (
      <div className="login">
        <div className="login-card">
          <Logo size={72} />
          <h1 className="login-title" dir="ltr"><span className="wm-a">Tea</span><span className="wm-b">Mlay</span></h1>
          <div className="login-he">טימלאי</div>
          <p className="muted">המלאי של Neat Team 1943<br />מה יש, איפה זה, ומה יוצא איתנו.</p>
          <button className="primary big google" onClick={signIn}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#fff" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z"/></svg>
            כניסה עם Google
          </button>
          <div className="login-foot"><InstallButton className="theme-toggle" /><ThemeToggle /></div>
        </div>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="center">
        <h1>אין חיבור</h1>
        <p className="muted">לא הצלחנו לטעון את החשבון שלך. בדרך כלל זו בעיית אינטרנט.</p>
        <p className="muted" dir="auto"><small>{loadError}</small></p>
        <button className="primary" onClick={reloadMe}>לנסות שוב</button>
      </div>
    );
  }
  if (!me || me.status === 'rejected') return <JoinForm rejected={me?.status === 'rejected'} />;
  if (me.status !== 'active') {
    return (
      <div className="center">
        <h1>עוד אין גישה</h1>
        <p>{me.status === 'pending' ? 'הבקשה שלך מחכה לאישור מנטור/ית.' : 'החשבון שלך בארכיון. אפשר לפנות למנטור/ית.'}</p>
        <button className="link" onClick={signOut}>יציאה</button>
      </div>
    );
  }
  const back = takeReturnTo();
  if (back && window.location.hash !== back) window.location.hash = back;
  const people = can('users.approve') || can('users.edit_membership');
  const admin = can('inventory.manage') || can('users.grant_permissions');
  // the same tabs, in the same order, as the links below
  const tabs = ['/', '/locations', '/away', '/packing', ...(people ? ['/people'] : []), ...(admin ? ['/admin'] : [])];
  return (
    <HashRouter>
      <header className="top">
        <NavLink to="/" className="brand-link" aria-label="ראשי"><Wordmark /></NavLink>
        <nav className="mainnav">
          <NavLink to="/" end><Icon name="parts" /><span>חלקים</span></NavLink>
          <NavLink to="/locations"><Icon name="places" /><span>מקומות</span></NavLink>
          <NavLink to="/away"><Icon name="away" /><span className="lg">מחוץ למקום</span><span className="sm">בחוץ</span></NavLink>
          <NavLink to="/packing"><Icon name="comp" /><span>צ׳קליסטים</span></NavLink>
          {people && <NavLink to="/people"><Icon name="people" /><span>אנשים</span></NavLink>}
          {admin && <NavLink to="/admin"><Icon name="admin" /><span>ניהול</span></NavLink>}
        </nav>
        <div className="who">
          <NavLink to="/scan" className="icon-btn scan-link" title="סריקת תווית QR" aria-label="סריקת תווית QR"><Icon name="scan" size={20} /></NavLink>
          <FeedbackButton />
          <TourButton />
          <InstallButton icon className="icon-btn hide-sm" />
          <ThemeToggle />
          <span className="avatar" title={me.full_name}>{initials(me.full_name)}</span>
          <span className="who-name hide-sm">{me.full_name}</span>
          <button className="icon-btn" onClick={signOut} title="יציאה" aria-label="יציאה"><Icon name="out" size={18} /></button>
        </div>
      </header>
      <Main tabs={swipeTabs ? tabs : []}>
        <InstallBar />
        <PageBoundary>
        <Routes>
          <Route path="/" element={<PartsPage />} />
          <Route path="/item/new" element={<ItemEditPage />} />
          <Route path="/item/:id" element={<ItemPage />} />
          <Route path="/item/:id/edit" element={<ItemEditPage />} />
          <Route path="/locations" element={<LocationsPage />} />
          <Route path="/location/:id" element={<LocationPage />} />
          <Route path="/away" element={<AwayPage />} />
          <Route path="/packing" element={<PackingListsPage />} />
          <Route path="/packing/:id" element={<PackingPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/people" element={<PeoplePage />} />
          <Route path="/labels" element={<Suspense fallback={<div className="pad muted">טוען…</div>}><LabelsPage /></Suspense>} />
          <Route path="/scan" element={<Suspense fallback={<div className="pad muted">טוען…</div>}><ScanPage /></Suspense>} />
          <Route path="*" element={<div className="pad">הדף לא נמצא.</div>} />
        </Routes>
        </PageBoundary>
      </Main>
    </HashRouter>
  );
}

export default function App() {
  return <><UpdateBar /><ErrorBoundary><SessionProvider><Gate /></SessionProvider></ErrorBoundary></>;
}
