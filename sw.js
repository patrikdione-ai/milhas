// Busca sempre a versão mais nova; sem internet (ou com internet lenta), usa a última que foi salva
const CACHE = 'milhas-v1';
const SHELL = ['./', 'prices.json', 'manifest.webmanifest', 'icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('milhas-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') c.put(r, res.clone());
      return res;
    }));
    return;
  }
  if (u.origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  const net = fetch(r.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = () => caches.open(CACHE).then(c => c.match(key));
  e.respondWith(Promise.race([
    net.then(async res => res.ok ? res : (await saved()) || res),
    new Promise(ok => setTimeout(ok, 4000)).then(async () => (await saved()) || net)
  ]).catch(async () => (await saved()) || Response.error()));
});
