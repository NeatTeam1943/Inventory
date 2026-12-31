import { useSyncExternalStore } from 'react';
import { practice } from './practice';
import { createSignal } from './signal';

/** A question before something that is hard to take back. `yes` is what the button does, in its own words. */
export interface Question { title: string; note?: string; yes: string; danger?: boolean }

let open: { question: Question; answer: (yes: boolean) => void } | null = null;
const changed = createSignal();

/** Ends the open question, if there is one. */
export function answer(yes: boolean) {
  const asked = open;
  open = null;
  changed.emit();
  asked?.answer(yes);
}

/** Asks in a window of the site (components/AskWindow) and tells if the person agreed. */
export function ask(question: Question): Promise<boolean> {
  if (practice) return Promise.resolve(true);   // nothing stops the guide to ask
  answer(false);
  return new Promise((resolve) => { open = { question, answer: resolve }; changed.emit(); });
}

export const useQuestion = () => useSyncExternalStore(changed.subscribe, () => open?.question ?? null);
