/* Service worker de l'appli INESA : l'interface s'ouvre même sans réseau. */
const CACHE = 'inesa-gestion-v2';
const FICHIERS = ["./","./index.html","./manifest.webmanifest","./icone-192.png","../assets/css/site.css","../assets/css/app.css","../assets/js/donnees.js","../assets/js/commun.js","../assets/css/da/04.css","../assets/fonts/variantes/instrument-serif-latin-400-normal.woff2","../assets/js/documents.js","../assets/js/../vendor/jspdf.umd.min.js","../assets/js/relais.js","../assets/js/pdf.js","../assets/js/gestion.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copie = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copie)); return r; }).catch(() => caches.match(e.request)));
});
