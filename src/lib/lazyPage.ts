import { lazy, type ComponentType } from 'react';

/** A page whose code is fetched only when it is opened. One failed fetch gets a second try. */
export const lazyPage = (load: () => Promise<{ default: ComponentType }>) =>
  lazy(() => load().catch(async () => {
    await new Promise((r) => setTimeout(r, 700));
    return load();
  }));
