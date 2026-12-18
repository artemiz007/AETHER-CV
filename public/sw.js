/*
 * AETHER // CV — app-shell service worker
 * =======================================
 * Caches only the static app shell so the studio opens and runs offline
 * after the first visit:
 *   - the start page (`./`, i.e. the exported HTML shell)
 *   - the manifest and PNG icons
 *   - hashed build assets under `_next/static/` (JS, CSS, fonts) as they are used
 *
 * Never cached, never transmitted anywhere:
 *   - resume data or settings (they live in localStorage and are not network requests)
 *   - PDF/JSON/DOCX/TXT files the visitor imports (read locally with FileReader)
 *   - any non-GET request, and any cross-origin request (this worker only
 *     handles same-origin URLs inside its scope; everything else goes straight
 *     to the network untouched)
 *   - requests with a Range header (PDF.js reads imported PDFs in ranges)
 *
 * All paths are relative to this file, so the same worker works at the site
 * root and under a GitHub Pages base path such as /AETHER-CV/ (scope = the
 * folder that contains sw.js).
 */

const VERSION = "v1";
const CACHE = `aether-cv-shell-${VERSION}`;

/** Static shell files precached on install (resolved against this worker's URL). */
const PRECACHE = [
  "./",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
];

/** Runtime-cached build assets, relative to the scope root. */
const STATIC_PREFIXES = ["_next/static/", "icons/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // allSettled: a single missing file (for example before icons exist) must not block install.
      await Promise.allSettled(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" }))));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop caches from previous shell versions.
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith("aether-cv-shell-") && key !== CACHE).map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

/** True for same-origin GETs inside this worker's scope. */
function isCacheableRequest(request, scopeUrl) {
  if (request.method !== "GET") return false;
  if (request.headers.has("range")) return false;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return false;
  }
  if (url.origin !== self.location.origin) return false;
  return url.href.startsWith(scopeUrl.href);
}

/** Network-first for the HTML shell: always try to get the newest page; fall back to the cached shell offline. */
async function handleNavigation(request, scopeUrl) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === "basic") {
      cache.put(scopeUrl.href, response.clone()).catch(() => undefined);
    }
    return response;
  } catch (error) {
    const cached = (await cache.match(scopeUrl.href)) || (await cache.match(request, { ignoreSearch: true }));
    if (cached) return cached;
    throw error;
  }
}

/** Cache-first for content-hashed build assets; fetched copies are stored under the scope. */
async function handleStatic(request, scopeUrl) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: false });
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok && response.type === "basic") {
    cache.put(request, response.clone()).catch(() => undefined);
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const scopeUrl = new URL("./", self.registration.scope);
  if (!isCacheableRequest(request, scopeUrl)) return;

  const url = new URL(request.url);
  const relativePath = url.pathname.slice(scopeUrl.pathname.length);

  // Navigations (the studio page, ?query variants, reloads): network first, cached shell offline.
  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request, scopeUrl));
    return;
  }

  // Content-hashed build output and icons: cache first.
  if (STATIC_PREFIXES.some((prefix) => relativePath.startsWith(prefix))) {
    event.respondWith(handleStatic(request, scopeUrl));
    return;
  }

  // Everything else (manifest, anything unexpected) goes straight to the network; not intercepted.
});
