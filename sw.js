/* =====================================================================
   Offline-Modus für die Malle-2027-Bootcamp-App
   Diese Datei muss im selben Ordner liegen wie index.html.

   Sie speichert die Seite auf dem Handy, damit die App auch ohne Internet
   startet. Mit Netz wird immer die neueste Version geladen (max. WAIT_MS
   warten, danach kommt die gespeicherte Version und die neue beim nächsten Mal).
   Das Scoreboard (Firebase) läuft NICHT hierüber – nicht gesendete Getränke
   schickt die App selbst nach, sobald wieder Netz da ist.
   ===================================================================== */
const CACHE = 'malle27-app';
const PAGE = new URL('./', self.registration.scope).href;
const WAIT_MS = 3500;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.add(new Request(PAGE, { cache: 'reload' })))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Nur die App-Seite selbst (…/ oder …/index.html), alles andere geht ganz normal ins Netz */
function isPage(req) {
  if (req.method !== 'GET' || req.mode !== 'navigate') return false;
  const u = new URL(req.url), scope = new URL(self.registration.scope);
  if (u.origin !== scope.origin) return false;
  return u.pathname === scope.pathname || u.pathname === scope.pathname + 'index.html';
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (!isPage(req)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(PAGE);
    const net = fetch(req).then(r => {
      const html = (r.headers.get('content-type') || '').includes('text/html');
      if (r.ok && html && !r.redirected) cache.put(PAGE, r.clone());
      return r;
    });
    if (!cached) return net;                       // erster Besuch: nur übers Netz
    e.waitUntil(net.catch(() => {}));              // neue Version im Hintergrund speichern
    const fromNet = net.then(r => (r.ok ? r : cached), () => cached);
    const timeout = new Promise(res => setTimeout(() => res(cached), WAIT_MS));
    return Promise.race([fromNet, timeout]);
  })());
});
