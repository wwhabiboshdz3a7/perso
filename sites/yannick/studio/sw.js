// Service worker : l'application s'ouvre même sans réseau (au bord du terrain).
const VERSION = 'studio-yb-v1';
const FICHIERS = ['./', './index.html', './studio.css', './studio.js', './manifest.webmanifest', './icones/icone-192.png',
  '../commun/polices.css', '../commun/donnees.js', '../commun/magasin.js', '../commun/modeles.js', '../commun/legendes.js', '../commun/regles.js', '../commun/contenu.js', '../commun/semis.js',
  '../commun/fonts/barlow-condensed-latin-700-normal.woff2', '../commun/fonts/barlow-condensed-latin-800-normal.woff2', '../commun/fonts/dm-sans-latin-400-normal.woff2',
  '../commun/fonts/dm-sans-latin-500-normal.woff2', '../commun/fonts/dm-sans-latin-700-normal.woff2', '../commun/fonts/lora-latin-600-normal.woff2', '../commun/fonts/lora-latin-400-italic.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSION).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Réseau d'abord (pour avoir la dernière version), cache si pas de réseau
  e.respondWith(fetch(e.request).then((r) => { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); return r; }).catch(() => caches.match(e.request)));
});
