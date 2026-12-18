import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { configured } from './lib/supabase';
import { SessionProvider, useSession } from './lib/session';
import { PartsPage } from './pages/PartsPage';
import { ItemPage } from './pages/ItemPage';
import { ItemEditPage } from './pages/ItemEditPage';
import { AwayPage, LocationPage, LocationsPage } from './pages/LocationsPage';
import { PackingListsPage, PackingPage } from './pages/PackingPages';
import { AdminPage } from './pages/AdminPage';
import { JoinForm, PeoplePage } from './pages/PeoplePage';
import { BomListPage, BomPage } from './pages/BomPages';

function Gate() {
  const { session, me, loading, signIn, signOut, can } = useSession();
  if (!configured) return <div className="center"><h1>מלאי</h1><p>חסרות הגדרות Supabase (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).</p></div>;
  if (!session) {
    return (
      <div className="center">
        <h1>מלאי · Neat Team 1943</h1>
        <button className="primary big" onClick={signIn}>כניסה עם Google</button>
      </div>
    );
  }
  if (loading) return <div className="center muted">טוען…</div>;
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
  return (
    <HashRouter>
      <header className="top">
        <strong className="brand">מלאי</strong>
        <nav>
          <NavLink to="/" end>חלקים</NavLink>
          <NavLink to="/locations">מקומות</NavLink>
          <NavLink to="/away">מחוץ למקום</NavLink>
          <NavLink to="/packing">תחרויות</NavLink>
          <NavLink to="/bom">BOM</NavLink>
          {(can('users.approve') || can('users.edit_membership')) && <NavLink to="/people">אנשים</NavLink>}
          {(can('inventory.manage') || can('users.grant_permissions')) && <NavLink to="/admin">ניהול</NavLink>}
        </nav>
        <span className="who">{me.full_name} <button className="link" onClick={signOut}>יציאה</button></span>
      </header>
      <main>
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
          <Route path="/bom" element={<BomListPage />} />
          <Route path="/bom/:id" element={<BomPage />} />
          <Route path="*" element={<div className="pad">הדף לא נמצא.</div>} />
        </Routes>
      </main>
    </HashRouter>
  );
}

export default function App() {
  return <SessionProvider><Gate /></SessionProvider>;
}
