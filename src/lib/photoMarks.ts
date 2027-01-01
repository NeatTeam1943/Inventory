import { useSyncExternalStore } from 'react';
import { practice } from './practice';
import { createSignal } from './signal';

// The squares on a place's photo can be hidden, to see the photo itself (issue 172). Each person
// chooses for themselves; kept on the device. The guide points at the squares, so there they always show.
const HIDDEN = 'teamlay-marks-hidden';
const changed = createSignal();
export const useMarksHidden = () => useSyncExternalStore(changed.subscribe, () => !practice && localStorage.getItem(HIDDEN) === '1');
export function setMarksHidden(hidden: boolean) {
  if (hidden) localStorage.setItem(HIDDEN, '1'); else localStorage.removeItem(HIDDEN);
  changed.emit();
}
