// Lets the installed app open with a weak or missing connection. Only the site's own files are
// kept; the inventory itself (Supabase) always comes from the network, so nobody sees old amounts.
const CACHE = 'teamlay-app-v1';
const PAGE = new URL('./', self.registration.scope).href;
const ASSETS = PAGE + 'assets/';
const SLOW_MS = 5000;
const KEEP = 120;   // files of older versions beyond this are dropped, oldest first

async function savePage(res) {
  const cache = await caches.open(CACHE);
  const html = await res.clone().text();
  // the page is saved only together with the files it needs, so a saved page always opens
  const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => new URL(m[1], PAGE).href).filter((u) => u.startsWith(ASSETS));
  await Promise.all(files.map(async (u) => { if (!(await cache.match(u, { ignoreVary: true }))) await cache.add(u); }));
  await cache.put(PAGE, res);
  const old = (await cache.keys()).filter((r) => r.url.startsWith(ASSETS) && !files.includes(r.url));
  await Promise.all(old.slice(0, Math.max(0, old.length - KEEP)).map((r) => cache.delete(r)));
}

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(fetch(PAGE, { cache: 'no-cache' }).then((res) => { if (!res.ok) throw new Error(`page ${res.status}`); return savePage(res); }));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // other apps can live on the same address, so only our own old caches are removed
  for (const k of await caches.keys()) if (k.startsWith('teamlay-app-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// Newest page first. The saved one is used only when the network fails or takes too long.
async function openPage(e) {
  const fromNet = fetch(e.request);
  e.waitUntil(fromNet.then((res) => (res.ok ? savePage(res.clone()) : undefined)).catch(() => {}));
  const saved = await caches.match(PAGE, { cacheName: CACHE, ignoreVary: true });
  if (!saved) return fromNet;
  // the person asked for the new version (?v=): a slow connection must not bring the old one back
  if (new URL(e.request.url).searchParams.has('v')) return fromNet.catch(() => saved);
  const slow = new Promise((r) => setTimeout(() => r(saved), SLOW_MS));
  return Promise.race([fromNet.catch(() => saved), slow]);
}

// Built files have their content in their name, so a saved copy is never out of date.
async function openAsset(e) {
  const saved = await caches.match(e.request, { cacheName: CACHE, ignoreVary: true });
  if (saved) return saved;
  const res = await fetch(e.request);
  if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {})); }
  return res;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.mode === 'navigate' && (url === PAGE || url === PAGE + 'index.html')) e.respondWith(openPage(e));
  else if (url.startsWith(ASSETS)) e.respondWith(openAsset(e));
});
