import { useEffect } from 'react';

/** Listens to the keyboard on the whole page. `onKey` must keep its identity between renders (useCallback), or be null to stop. */
export function useKeys(onKey: ((key: string) => void) | null) {
  useEffect(() => {
    if (!onKey) return;
    const listen = (e: KeyboardEvent) => onKey(e.key);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, [onKey]);
}
