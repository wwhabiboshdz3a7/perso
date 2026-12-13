// Garde la coquille disponible hors ligne. Les documents sont mis en cache par adaptateur.js.
const VERSION = 'coquille-v1';
const FICHIERS = ['./', 'index.html', 'chargeur.js', 'adaptateur.js', 'logo.svg', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png',
  'dm-sans-latin-400-normal.woff2', 'dm-sans-latin-500-normal.woff2', 'lora-latin-600-normal.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('coquille-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Réseau d'abord pour toujours avoir la dernière coquille, cache si hors ligne.
  e.respondWith(fetch(e.request).then(r => { const copie = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copie)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
