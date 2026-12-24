/* Daily Audio Briefing service worker — offline app shell + last data */
const CACHE = "daily-briefing-v2";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin === location.origin) {
    // Page itself: network-first so fixes reach the phone immediately,
    // cache only as offline fallback. Other shell assets cache-first.
    if (e.request.mode === "navigate" || url.pathname.endsWith("index.html")) {
      e.respondWith(fetch(e.request).then(r => {
        if (r.ok) caches.open(CACHE).then(c => c.put("./index.html", r.clone()));
        return r;
      }).catch(() => caches.match("./index.html", { ignoreSearch: true })));
      return;
    }
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
      const net = fetch(e.request).then(r => {
        if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone()));
        return r;
      }).catch(() => hit);
      return hit || net;
    }));
  } else {
    // Weather/news: network-first, fall back to last saved copy offline.
    e.respondWith(fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request)));
  }
});
