// Интернетсіз ашылу үшін файлдарды телефонда сақтайды. __…__ орындарын build-web.mjs толтырады.
const SHELL = 'shell-__VERSION__', DATA = 'data', TILES = 'tiles';
const FILES = __FILES__, DATAFILES = __DATA__;
const TILE_MAX = 500, TILE_AGE = 14 * 864e5;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(SHELL);
  await c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })));
  const d = await caches.open(DATA);
  await Promise.allSettled(DATAFILES.map((u) => d.add(new Request(u, { cache: 'no-cache' }))));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('shell-') && k !== SHELL) await caches.delete(k);
  await self.clients.claim();
})()));

// Дерек: алдымен интернеттен, 6 секундта келмесе не байланыс жоқ болса, сақталғаны
async function data(req) {
  const c = await caches.open(DATA);
  const net = fetch(req.url, { cache: 'no-cache' }).then(async (r) => { if (r.ok) await c.put(req.url, r.clone()); return r; });
  net.catch(() => {});
  const old = await c.match(req.url);
  if (!old) return net;
  const r = await Promise.race([net.catch(() => null), new Promise((s) => setTimeout(s, 6000))]);
  return r?.ok ? r : old;
}
// Карта суреті: тек қаралған жерлер сақталады, алдын ала жүктелмейді
async function tile(req, e) {
  const c = await caches.open(TILES), old = await c.match(req);
  const load = async () => {
    const r = await fetch(req);
    if (r.ok) { await c.put(req, r.clone()); const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - TILE_MAX))) await c.delete(x); }
    return r;
  };
  if (!old) return load();
  if (Date.now() - Date.parse(old.headers.get('date') || 0) > TILE_AGE) e.waitUntil(load().catch(() => {}));
  return old;
}
self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (u.hostname === 'tile.openstreetmap.org') return e.respondWith(tile(req, e));
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (u.pathname.includes('/data/')) return e.respondWith(data(req));
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    return (await c.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true })) || fetch(req);
  })());
});
