// Service worker BNZEE MARKET: jaringan dulu (selalu ambil yang terbaru), cadangan dari cache saat offline.
// Permintaan ke /api dan ke layanan luar (Supabase, Midtrans) tidak pernah disimpan, jadi data pribadi tidak masuk cache.
const V = "bm-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(["/offline.html"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(
    fetch(r).then((res) => {
      if (res.ok && res.type === "basic") { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); }
      return res;
    }).catch(() => caches.match(r).then((m) => m || (r.mode === "navigate" ? caches.match("/offline.html") : Response.error())))
  );
});
