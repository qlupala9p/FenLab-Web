// Fiola service worker, version 1.10.0.
// Pages and small files: network first, the kept copy only when offline. The big Unity files carry ?v=<content hash>, so a kept
// copy can never be old: cache first, on phones too. A file that did not change between versions is not downloaded again.
const CACHE = 'fiola-1';
const BUILD = ["Build/WebGL.loader.js?v=46e9d667b2", "Build/WebGL.framework.js?v=be3a93462f", "Build/WebGL.wasm?v=ce2e67f67b", "Build/WebGL.data?v=cbb4f163bf"];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys(), old = keys.filter(k => k.startsWith('fenlab-') || (k.startsWith('fiola-') && k !== CACHE));
  await Promise.all(old.map(k => caches.delete(k)));
  const c = await caches.open(CACHE), keep = BUILD.map(u => new URL(u, self.registration.scope).href);
  for (const r of await c.keys()) if (new URL(r.url).pathname.includes('/Build/') && !keep.includes(r.url)) await c.delete(r);
  await self.clients.claim();
  // enough of the page for an offline start after a single visit
  await Promise.all(['./', 'TemplateData/style.css', 'TemplateData/unity-logo-dark.png', 'manifest.webmanifest', 'icon-192.png'].map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => {})));
  // the older worker answered with a kept index.html: reload those tabs once so that nobody stays on the old version
  if (keys.some(k => k.startsWith('fenlab-'))) for (const w of await self.clients.matchAll({ type: 'window' })) w.navigate(w.url).catch(() => {});
})()));
async function keepCopy(url, res) { try { await (await caches.open(CACHE)).put(url, res); } catch (err) { /* storage full: the game still runs, only without a copy */ } }
async function big(e) {
  const hit = await (await caches.open(CACHE)).match(e.request.url); if (hit) return hit;
  const res = await fetch(e.request); if (res.status === 200) e.waitUntil(keepCopy(e.request.url, res.clone())); return res;
}
async function fresh(e) {
  const page = e.request.mode === 'navigate', url = e.request.url.split(/[?#]/)[0];
  try {
    const res = await (page ? fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin', redirect: 'manual' }) : fetch(e.request));
    if (res.status === 200) e.waitUntil(keepCopy(url, res.clone())); return res;
  } catch (err) {
    const c = await caches.open(CACHE), hit = await c.match(url) || (page && await c.match(new URL('index.html', self.registration.scope).href)) || (page && await c.match(self.registration.scope));
    if (hit) return hit; throw err;
  }
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || r.headers.has('range')) return;
  e.respondWith(u.pathname.includes('/Build/') && u.searchParams.has('v') ? big(e) : fresh(e));
});
