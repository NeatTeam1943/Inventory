import { useSyncExternalStore } from 'react';

// Chrome, Edge and Samsung Internet hand over an install prompt that the site opens with its own
// button. Safari on iPhone has none: there the person adds the app from the share menu.
interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

export type InstallWay = 'prompt' | 'ios' | null;
let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
// an iPad introduces itself as a Mac, but no Mac has a touch screen
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** Called once, before the page is drawn: the browser offers the prompt early and only once. */
export function setupInstall() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e as InstallPrompt; changed(); });
  window.addEventListener('appinstalled', () => { prompt = null; changed(); });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}); });
  }
}

const way = (): InstallWay => (isInstalled() ? null : prompt ? 'prompt' : isIos ? 'ios' : null);

/** How this device can install the app now, or null when it is installed or can't be. */
export const useInstallWay = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, way);

export async function openInstallPrompt() {
  const p = prompt;
  if (!p) return;
  prompt = null;   // a prompt opens only once; the browser sends a new one if it was refused
  await p.prompt();
  await p.userChoice;
  changed();
}
