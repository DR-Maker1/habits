/* Service worker: makes the app open instantly, work offline, and update itself.

   - Files are served from a local cache, so the app opens with no connection.
   - Each time the app is opened (or brought back to the screen), the page asks this
     worker to check for an update: it re-downloads the app's files and compares them
     with the cached copies. If anything changed, the new files replace the old ones
     all at once and the page reloads into the new version. No version number to bump.
   - All paths are relative, so it works from https://USER.github.io/habits/ as well
     as from the root of a local server. */

const CACHE = 'habits-app';

const FILES = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

const fresh = (url) => fetch(new Request(url, { cache: 'no-cache' }));

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const responses = await Promise.all(FILES.map(fresh));
    if (responses.every((r) => r.ok)) await Promise.all(FILES.map((url, i) => cache.put(url, responses[i])));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Remove caches from older versions of this worker (habits-v1, habits-v2, …).
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    } catch {
      // Offline and not cached: fall back to the app itself for page loads.
      if (request.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});

/** Download every file again; if any differ from the cache, swap them all in. */
async function checkForUpdate() {
  const cache = await caches.open(CACHE);
  let responses;
  try {
    responses = await Promise.all(FILES.map(fresh));
  } catch {
    return false; // offline: keep the current version
  }
  if (!responses.every((r) => r.ok)) return false; // mid-deploy or server error: try again later

  let changed = false;
  for (let i = 0; i < FILES.length && !changed; i++) {
    const old = await cache.match(FILES[i]);
    if (!old) { changed = true; break; }
    const [a, b] = await Promise.all([old.arrayBuffer(), responses[i].clone().arrayBuffer()]);
    if (a.byteLength !== b.byteLength) { changed = true; break; }
    const x = new Uint8Array(a);
    const y = new Uint8Array(b);
    for (let j = 0; j < x.length; j++) if (x[j] !== y[j]) { changed = true; break; }
  }
  if (changed) await Promise.all(FILES.map((url, i) => cache.put(url, responses[i])));
  return changed;
}

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'check-update') return;
  const reply = event.ports[0];
  event.waitUntil(checkForUpdate().then(
    (updated) => reply && reply.postMessage({ updated }),
    () => reply && reply.postMessage({ updated: false }),
  ));
});
