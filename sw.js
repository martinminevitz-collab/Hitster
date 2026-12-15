/* Service worker mínimo para que la app se pueda instalar.
   Siempre pide la versión nueva a internet; solo si no hay conexión usa la última copia guardada. */
const CACHE = "hitster-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Spotify, MusicBrainz y fuentes van directo
  if (/\.mp4$/i.test(url.pathname)) return; // los videos van directo (el navegador los pide de a pedazos)
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }) // le pregunta siempre a GitHub si hay versión nueva (si no cambió, no se baja de nuevo)
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
