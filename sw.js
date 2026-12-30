// Pages come fresh from the network when there is one, and from the saved copy when there isn't.
// Everything else (map data, fonts, icons) is answered from the saved copy at once and refreshed behind the scenes.
// On install every game is saved, so every game works offline after the first visit to any of them.
// Release checklist: change this version here AND in every ?v= in the pages (tests/run.js checks they match).
const C = "mapelago-0.15.93";
const PRE = [
  "./", "city.html", "country.html", "bigger.html", "bigger-country.html", "voyage.html", "fathoms.html", "stamps.html", "crossings.html", "history.html",
  "dead-reckoning.html", "dead-reckoning.js?v=0.15.93",
  "daily.html", "daily.js?v=0.15.93", "daily-data.js?v=0.15.93", "daily-plan.js?v=0.15.93", "bigger-city.html", "bigger.js?v=0.15.93", "bigger-data.js?v=0.15.93", "un-cities.js?v=0.15.93",
  "ballast.html", "ballast.js?v=0.15.93", "ballast-data.js?v=0.15.93", "vendor/matter.min.js?v=0.15.93", "vendor/decomp.min.js?v=0.15.93",
  "offline.html", "analytics.js?v=0.15.93", "copy.js?v=0.15.93", "history.js?v=0.15.93", "history-data.js?v=0.15.93", "history-places.js?v=0.15.93", "site.js?v=0.15.93", "chart.js?v=0.15.93", "finish.js?v=0.15.93", "extras.js?v=0.15.93", "shapes.js?v=0.15.93", "world.js?v=0.15.93", "world-lite.js?v=0.15.93", "site.css", "favicon.svg?i=2", "icon-180.png?i=2", "manifest.webmanifest",
  "ink.css?v=0.15.93", "ink/frame.svg?v=0.15.93", "ink/frame-ink.svg?v=0.15.93", "ink/blots.svg?v=0.15.93", "ink/hatch.svg?v=0.15.93", "ink/paper.jpg?v=0.15.93", "ink/art/city.svg?v=0.15.93", "ink/art/country.svg?v=0.15.93", "ink/art/bigger.svg?v=0.15.93", "ink/art/bigcountry.svg?v=0.15.93", "ink/art/voyage.svg?v=0.15.93", "ink/art/fathoms.svg?v=0.15.93", "ink/art/stamps.svg?v=0.15.93", "ink/art/crossings.svg?v=0.15.93", "ink/art/reckoning.svg?v=0.15.93", "ink/art/ballast.svg?v=0.15.93", "ink/art/history.svg?v=0.15.93", "ink/art/daily.svg?v=0.15.93", "ink/art/home.svg?v=0.15.93",
  "ink/deep.svg?v=0.15.93", "ink/boat.svg?v=0.15.93", "ink/marks.svg?v=0.15.93", "ink/sounding.svg?v=0.15.93", "ink/icons.svg?v=0.15.93", "ink/hand.svg?v=0.15.93", "ink/desk.svg?v=0.15.93", "ink/lamp.svg?v=0.15.93",
  "fonts/anton-latin-400-normal.woff2", "fonts/patrick-hand-sc-latin-400-normal.woff2", "fonts/patrick-hand-latin-400-normal.woff2",
  "fonts/overpass-latin-400-normal.woff2", "fonts/overpass-latin-600-normal.woff2",
  "fonts/overpass-latin-800-normal.woff2", "fonts/overpass-latin-800-italic.woff2"
];
self.addEventListener("install", (e) => {
  self.skipWaiting();
  // One file failing (a flaky connection) must not stop the rest from being saved.
  e.waitUntil(caches.open(C).then((c) => Promise.all(PRE.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {})))));
});
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  // Only this site's own files are ever saved. Other hosts (such as the visit-counting beacon, when it is switched on) pass straight through.
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(C).then((c) => c.put(r, copy)); } return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then((hit) => hit || caches.match("offline.html"))));
    return;
  }
  e.respondWith(caches.open(C).then((c) => c.match(r).then((hit) => { const net = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit); return hit || net; })));
});
