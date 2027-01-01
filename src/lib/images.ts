import { useEffect, useState } from 'react';
import { api } from './api';
import { compressImage } from './compressImage';

// Location photos are big (up to ~300 KB each), so they are not part of the
// location list. Each one is fetched when a page shows it and kept for the visit.
const cache = new Map<number, Promise<string | null>>();

const THUMB_SIDE = 160, THUMB_CHARS = 50_000;

/** Saves a new photo of a place, with its small copy for the places list. */
export async function saveLocationPhoto(id: number, file: File) {
  const [image, thumb] = await Promise.all([compressImage(file), compressImage(file, THUMB_SIDE, THUMB_CHARS)]);
  await api.setLocationImage(id, image, thumb);
  cache.set(id, Promise.resolve(image));
}

function fetchImage(id: number): Promise<string | null> {
  const known = cache.get(id);
  if (known) return known;
  const image = api.locationImage(id).catch(() => { cache.delete(id); return null; });
  cache.set(id, image);
  return image;
}

/** The photo of a place. undefined = still loading; null = it has none, or it could not be loaded. */
export function useLocationImage(id: number | null | undefined, hasImage: boolean | undefined): string | null | undefined {
  const [loaded, setLoaded] = useState<{ id: number; src: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    setLoaded(null);
    if (id == null || !hasImage) return;
    fetchImage(id).then((src) => { if (alive) setLoaded({ id, src }); });
    return () => { alive = false; };
  }, [id, hasImage]);
  if (id == null || !hasImage) return null;
  return loaded?.id === id ? loaded.src : undefined;   // not the photo of the place that was shown before
}
