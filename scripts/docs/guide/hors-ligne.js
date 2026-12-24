// Le guide gardé sur l'appareil par son bouton « Télécharger » (`garderHorsLigne`, `page.html`) s'ouvre sans réseau, à la même adresse.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  if (e.request.mode === 'navigate') e.respondWith(caches.match(self.registration.scope).then((gardee) => gardee ?? fetch(e.request)))
})
