import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// Rubik is bundled with the app (not from Google Fonts) so it also works in
// feedback screenshots, which can only embed same-site fonts.
import '@fontsource/rubik/hebrew-400.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/hebrew-500.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/hebrew-600.css';
import '@fontsource/rubik/latin-600.css';
import '@fontsource/rubik/hebrew-700.css';
import '@fontsource/rubik/latin-700.css';
import './styles/index.css';
import { applyTheme, initialTheme } from './lib/theme';
import { practice } from './lib/practice';
import { setupInstall } from './lib/install';
import { tidyAddress } from './lib/version';

const root = createRoot(document.getElementById('root')!);
applyTheme(initialTheme());
if (practice) {
  const start = practice;
  void import('./practice/start').then((m) => m.startPractice(root, start));
} else {
  tidyAddress();
  setupInstall();
  root.render(<StrictMode><App /></StrictMode>);
}
