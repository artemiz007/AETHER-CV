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
 *
 * v2 (boot-curtain hardening)
 *   - A navigation never waits on a hung network for long: after NAV_TIMEOUT_MS the cached shell
 *     is served and the network fetch keeps running in the background to refresh that shell.
 *   - Redirected responses are never stored (browsers refuse to replay a redirected response for
 *     a navigation), and any redirected entry found in an older cache is re-wrapped before use.
 *   - Only a fresh, successful, non-redirected navigation updates the cached shell, so the cache
 *     always holds an HTML/JS pair that were published together.
 */

const VERSION = "v3";
const CACHE = `aether-cv-shell-${VERSION}`;

/** How long a navigation waits for the network before the cached shell takes over (ms). */
const NAV_TIMEOUT_MS = 4500;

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
const STATIC_PREFIXES = ["_next/static/", "icons/", "tesseract/"];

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

/** True when a response may be stored and later replayed for a same-origin request. */
function isStorable(response) {
  return Boolean(response && response.ok && response.type === "basic" && !response.redirected);
}

/** Reads a cached entry back as a response the browser will accept for a navigation. */
function replayable(response) {
  if (response.redirected) {
    // Older caches could hold a redirected copy (for example `/AETHER-CV` → `/AETHER-CV/`).
    // Re-wrap it as a plain 200 so the navigation is not rejected.
    return response
      .blob()
      .then((body) => new Response(body, { status: 200, headers: response.headers }))
      .catch(() => undefined);
  }
  return Promise.resolve(response);
}

/** Cached HTML shell for this navigation, if there is one. */
async function cachedShell(cache, request, scopeUrl) {
  const candidates = [];
  try {
    candidates.push(await cache.match(request, { ignoreSearch: true }));
  } catch {
    /* ignoreSearch unsupported: fall through to the scope URL */
  }
  if (!candidates[0]) {
    try {
      candidates.push(await cache.match(scopeUrl.href));
    } catch {
      /* no cached shell */
    }
  }
  for (const candidate of candidates) {
    if (!candidate) continue;
    const usable = await replayable(candidate);
    if (usable) return usable;
  }
  return null;
}

/**
 * Network-first for the HTML shell: always prefer the newest page, but never hang on a slow
 * network — after NAV_TIMEOUT_MS the cached shell answers and the fetch finishes in the
 * background so the next visit gets the fresh copy.
 */
async function handleNavigation(request, scopeUrl) {
  const cache = await caches.open(CACHE);

  const network = fetch(request).then(async (response) => {
    if (isStorable(response)) {
      try {
        await cache.put(scopeUrl.href, response.clone());
      } catch {
        /* quota or storage failure: serving the response still works */
      }
    }
    return response;
  });
  // The race below may abandon this promise; keep a rejection from surfacing as unhandled.
  network.catch(() => undefined);

  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), NAV_TIMEOUT_MS);
  });
  const first = await Promise.race([network.catch(() => null), timeout]).finally(() => clearTimeout(timer));
  if (first) return first;

  const cached = await cachedShell(cache, request, scopeUrl);
  if (cached) return cached;

  // Nothing cached yet: wait for the real answer (or its failure).
  return network;
}

/** Cache-first for content-hashed build assets; fetched copies are stored under the scope. */
async function handleStatic(request, scopeUrl) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: false });
  if (cached) return cached;
  const response = await fetch(request);
  if (isStorable(response)) {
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
