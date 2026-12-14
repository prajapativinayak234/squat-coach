// Squat Coach offline support. Everything stays on this device: this only keeps
// copies of the app and the body-tracking files so the coach works without internet.
const APP = "coach-app-v2";
const LIBS = "coach-libs-v1"; // versioned MediaPipe files never change, so they are kept
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-180.png"];
const LIB_HOSTS = ["https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/", "https://storage.googleapis.com/mediapipe-models/pose_landmarker/"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== APP && k !== LIBS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = req.url;
  if (LIB_HOSTS.some(h => url.startsWith(h))) {
    // cache first: big files, fetched once
    e.respondWith(caches.open(LIBS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (new URL(url).origin !== self.location.origin) return;
  // the app itself: newest from the network, the saved copy when offline
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(req, copy)); }
    return res;
  }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
