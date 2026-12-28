import { useEffect, useState } from 'react';
import teapot from '../assets/teapot-logo.png';
import teapotNeat from '../assets/teapot-logo-neat.png';

// Teamlay = team + מלאי, which sounds like "tea" + מלאי: a teapot full of rivets.
// Transparent background; Neat mode swaps to a cream teapot so it shows on dark blue.
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo-mark" style={{ width: size, height: size }} aria-hidden="true">
      <img src={teapot} alt="" className="logo-light" draggable={false} />
      <img src={teapotNeat} alt="" className="logo-neat" draggable={false} />
    </span>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark" aria-label="Teamlay">
      <Logo />
      <span className="wm-text" dir="ltr"><span className="wm-a">Tea</span><span className="wm-b">Mlay</span></span>
    </span>
  );
}

const paths: Record<string, string> = {
  parts: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
  places: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h2M8 17h2',
  away: 'M14 4h6v6M20 4l-8 8M10 6H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4',
  comp: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3',
  admin: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  feedback: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM12 7v4M12 14h.01',
  scan: 'M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M8 8h3v3H8zM13 13h3v3h-3zM14.5 8.5h1M8.5 14.5h1',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-2.9 2.6-2.9 4M12 17.5h.01',
  install: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  share: 'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
};

export function Icon({ name, size = 20 }: { name: keyof typeof paths | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icon-svg">
      <path d={paths[name] ?? ''} />
    </svg>
  );
}

// Light, or "Neat mode": dark blue with light orange.
export type Theme = 'light' | 'neat';
const KEY = 'teamlay-theme';
export function initialTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'neat') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'neat' : 'light';
}
export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'neat' ? '#0a1a33' : '#ffffff');
}
export function useTheme(): [Theme, () => void] {
  const [t, setT] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) || initialTheme());
  useEffect(() => { applyTheme(t); localStorage.setItem(KEY, t); }, [t]);
  return [t, () => setT((x) => (x === 'neat' ? 'light' : 'neat'))];
}

export function ThemeToggle() {
  const [t, toggle] = useTheme();
  return (
    <button className="theme-toggle" onClick={toggle} title={t === 'neat' ? 'מצב רגיל' : 'Neat mode'} aria-label="החלפת מצב תצוגה">
      <Icon name={t === 'neat' ? 'sun' : 'moon'} size={18} />
      <span className="hide-sm">{t === 'neat' ? 'מצב רגיל' : 'Neat mode'}</span>
    </button>
  );
}
