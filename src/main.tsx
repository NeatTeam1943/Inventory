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
import './styles.css';
import { applyTheme, initialTheme } from './components/Brand';
import { setupInstall } from './lib/install';
import { tidyAddress } from './lib/version';

tidyAddress();
applyTheme(initialTheme());
setupInstall();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
