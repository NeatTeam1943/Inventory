import { useEffect, useState } from 'react';

// Light, or "Neat mode": dark blue with light orange.
export type Theme = 'light' | 'neat';
const KEY = 'teamlay-theme';

export function initialTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'neat') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'neat' : 'light';
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'neat' ? '#0a1a33' : '#ffffff');
}

export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) || initialTheme());
  useEffect(() => { applyTheme(theme); localStorage.setItem(KEY, theme); }, [theme]);
  return [theme, () => setTheme((t) => (t === 'neat' ? 'light' : 'neat'))];
}
