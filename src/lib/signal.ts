/** For useSyncExternalStore: whoever subscribed is called each time something changes. */
export function createSignal() {
  const listeners = new Set<() => void>();
  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    emit: () => listeners.forEach((listener) => listener()),
  };
}
