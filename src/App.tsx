import { Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Gate } from './components/gate/Gate';
import { Shell } from './components/shell/Shell';
import { Loading } from './components/ui';
import { UpdateBar } from './components/UpdateBar';
import { lazyPage } from './lib/lazyPage';
import { SessionProvider, takeReturnTo } from './lib/session';
import { ItemEditPage } from './pages/item/ItemEditPage';
import { ItemPage } from './pages/item/ItemPage';
import { AwayPage } from './pages/locations/AwayPage';
import { LocationPage } from './pages/locations/LocationPage';
import { LocationsPage } from './pages/locations/LocationsPage';
import { PackingListsPage } from './pages/packing/PackingListsPage';
import { PackingPage } from './pages/packing/PackingPage';
import { PartsPage } from './pages/parts/PartsPage';
import { PeoplePage } from './pages/people/PeoplePage';
import { SettingsPage } from './pages/settings/SettingsPage';

// QR codes and Excel files only load when someone opens those pages
const LabelsPage = lazyPage(() => import('./pages/labels/LabelsPage').then((m) => ({ default: m.LabelsPage })));
const ImportPage = lazyPage(() => import('./pages/import/ImportPage').then((m) => ({ default: m.ImportPage })));
const ScanPage = lazyPage(() => import('./pages/scan/ScanPage').then((m) => ({ default: m.ScanPage })));

/** Also shown by the guide, with made-up data (practice/). */
export function Pages() {
  return (
    <Routes>
      <Route path="/" element={<PartsPage />} />
      <Route path="/item/new" element={<ItemEditPage />} />
      <Route path="/item/import" element={<Suspense fallback={<Loading />}><ImportPage /></Suspense>} />
      <Route path="/item/:id" element={<ItemPage />} />
      <Route path="/item/:id/edit" element={<ItemEditPage />} />
      <Route path="/locations" element={<LocationsPage />} />
      <Route path="/location/:id" element={<LocationPage />} />
      <Route path="/away" element={<AwayPage />} />
      <Route path="/packing" element={<PackingListsPage />} />
      <Route path="/packing/:id" element={<PackingPage />} />
      <Route path="/settings" element={<SettingsPage part="templates" />} />
      <Route path="/settings/advanced" element={<SettingsPage part="advanced" />} />
      <Route path="/admin" element={<Navigate to="/settings/advanced" replace />} />   {/* its old address */}
      <Route path="/people" element={<PeoplePage />} />
      <Route path="/labels" element={<Suspense fallback={<Loading />}><LabelsPage /></Suspense>} />
      <Route path="/scan" element={<Suspense fallback={<Loading />}><ScanPage /></Suspense>} />
      <Route path="*" element={<div className="pad">הדף לא נמצא.</div>} />
    </Routes>
  );
}

function Site() {
  // before the router reads the address: the page they came for, if signing in was on the way to it
  const back = takeReturnTo();
  if (back && window.location.hash !== back) window.location.hash = back;
  return <HashRouter><Shell><Pages /></Shell></HashRouter>;
}

export default function App() {
  return (
    <>
      <UpdateBar />
      <ErrorBoundary>
        <SessionProvider>
          <Gate><Site /></Gate>
        </SessionProvider>
      </ErrorBoundary>
    </>
  );
}
