/* Opens without a connection. Raise V whenever app.js, app.css or index.html changes. */
const V = "density-1";
const SHELL = ["./", "app.css?v=1", "app.js?v=1", "voice.js?v=1", "icon-192.png"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith("density-") && k !== V && k !== "density-data" && k !== "density-img")
    .map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/data/")) {
    /* Numbers: ask the network first, use the saved copy when it fails.
       The header tells app.js that the copy is a saved one. */
    e.respondWith(caches.open("density-data").then((c) => fetch(e.request).then((r) => {
      if (r.ok) c.put(u.pathname, r.clone());
      return r;
    }).catch(() => c.match(u.pathname).then((r) => r
      ? r.blob().then((b) => new Response(b, { headers: { "content-type": "application/json", "x-saved": "1" } }))
      : Response.error()))));
    return;
  }
  if (u.pathname.includes("/img/")) { // logos and photos: once they are here, they stay
    e.respondWith(caches.open("density-img").then((c) => c.match(u.pathname).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) c.put(u.pathname, r.clone());
      return r;
    }))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: e.request.mode === "navigate" }).then((r) => r || fetch(e.request)));
});
