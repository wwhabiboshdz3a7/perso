// Service worker : l'application s'ouvre même sans réseau (au bord du terrain).
const VERSION = 'studio-ybsm-v4';
const FICHIERS = ['./', './index.html', './studio.css', './studio.js', './manifest.webmanifest', './icones/icone-192.png',
  '../commun/polices.css', '../commun/donnees.js', '../commun/magasin.js', '../commun/modeles.js', '../commun/legendes.js', '../commun/regles.js', '../commun/contenu.js', '../commun/semis.js',
  '../commun/fonts/montserrat-latin-400-normal.woff2', '../commun/fonts/montserrat-latin-600-normal.woff2', '../commun/fonts/montserrat-latin-700-normal.woff2', '../commun/fonts/montserrat-latin-800-normal.woff2',
  '../commun/fonts/archivo-latin-wdth-normal.woff2', '../commun/marque/logo-blanc.png', '../commun/marque/mono-blanc.png', '../commun/gabarits.js', '../commun/marque/favicon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Réseau d'abord (pour avoir la dernière version), cache si pas de réseau
  e.respondWith(fetch(e.request).then((r) => { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); return r; }).catch(() => caches.match(e.request)));
});
