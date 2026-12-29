// Offline copy. Always tries the network first, so nobody is shown old data while online.
const VERSION = "dev", CACHE = `jalvayu-${VERSION}`;
const D = ["districts", "district_temperature", "temperature", "glacier", "snow", "forest", "fire", "emissions", "rain", "projection", "terrain", "records", "lakes", "wind"].map(n => `data/${n}.json`);
const FILES = ["./", "index.html", "assets/style.css", "assets/js/main.js", "assets/js/i18n.js", "assets/js/plot.js", "assets/js/cloth.js", "assets/js/stats.js", "assets/fonts/anek-latin.woff2", "assets/fonts/anek-devanagari.woff2", "assets/img/icon.svg", ...D];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("jalvayu-") && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
