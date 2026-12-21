import { useEffect, useState } from 'react';
import { api } from './api';

// Location photos are big (up to ~300 KB each), so they are not part of the
// location list. Each one is fetched when a page shows it and kept for the visit.
const cache = new Map<number, Promise<string | null>>();

export function rememberLocationImage(id: number, image: string | null) {
  cache.set(id, Promise.resolve(image));
}

export function useLocationImage(id: number | null | undefined, hasImage: boolean | undefined): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setSrc(null);
    if (id == null || !hasImage) return;
    let p = cache.get(id);
    if (!p) {
      p = api.locationImage(id).catch(() => { cache.delete(id); return null; });
      cache.set(id, p);
    }
    p.then((s) => { if (alive) setSrc(s); });
    return () => { alive = false; };
  }, [id, hasImage]);
  return src;
}
