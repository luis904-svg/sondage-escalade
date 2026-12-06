// Hors ligne : l'app est gardée en cache et reste utilisable sans réseau.
const CACHE = 'sondage-v2';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/questions.js', 'js/places.js', 'js/store.js',
  'js/gestures.js', 'js/qr.js', 'js/export.js', 'data/places.json', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Réseau d'abord (toujours la dernière version), cache si hors ligne ou réseau trop lent.
  e.respondWith(caches.open(CACHE).then(async c => {
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    const slow = new Promise(res => setTimeout(res, 2500)).then(() => c.match(e.request, { ignoreSearch: true }));
    try { return await Promise.race([net, slow.then(h => h || net)]); }
    catch { return (await c.match(e.request, { ignoreSearch: true })) || Response.error(); }
  }));
});
