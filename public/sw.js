/* Athar service worker: hand-written, no dependency.
 * - navigations: network first, then the cached copy, then the offline page
 * - same-origin images, fonts, build assets, map outline: stale-while-revalidate
 * - never cached: admin, API (but the public monument and wall-name lists), testimony files, anything that is not a GET
 * - {type:"CACHE_URLS", urls} from the memory walk stores a route for use without network
 */
const VERSION = "athar-v6";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const LOCALES = ["ar", "fr", "en"];
const PRECACHE = [
  "/ar/offline", "/fr/offline", "/en/offline",
  "/manifest.webmanifest", "/icons/icon.svg", "/icons/icon-192.png", "/geo/tunisia.json",
  "/fonts/readex-arabic-400.woff2", "/fonts/readex-latin-400.woff2", "/fonts/athar-wordmark.woff2",
  "/fonts/reemkufi-arabic-700.woff2", "/fonts/cinzel-latin-600.woff2", "/demo/mosaic-strip.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      const assets = await caches.open(ASSETS);
      // one failing entry must not block the install
      await Promise.allSettled(
        PRECACHE.map(async (url) => {
          const res = await fetch(url, { credentials: "same-origin" });
          if (res.ok) await (url.endsWith("/offline") ? pages : assets).put(url, res);
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

const isPrivate = (url) =>
  url.pathname.startsWith("/admin") ||
  (url.pathname.startsWith("/api") && url.pathname !== "/api/monuments/nearby" && url.pathname !== "/api/wall/names") ||
  url.pathname.startsWith("/media/t/") ||
  url.pathname.includes("/track");

const isAsset = (url, request) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/fonts/") ||
  url.pathname.startsWith("/icons/") ||
  url.pathname.startsWith("/geo/") ||
  url.pathname.startsWith("/demo/") ||
  url.pathname.startsWith("/wall/") || // the 3D monument: scripts, fonts, baked stone, manifest
  url.pathname.startsWith("/media/") ||
  url.pathname === "/api/monuments/nearby" ||
  url.pathname === "/api/wall/names" || // public names of the 3D wall: shown at once, refreshed behind
  ["image", "font", "style", "script"].includes(request.destination);

function localeOf(url) {
  const first = url.pathname.split("/")[1];
  return LOCALES.includes(first) ? first : "ar";
}

async function networkFirst(request, url) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(request);
    if (res.ok && res.type === "basic") cache.put(request, res.clone());
    return res;
  } catch {
    const hit = (await cache.match(request)) || (await cache.match(url.pathname));
    if (hit) return hit;
    const offline = await cache.match(`/${localeOf(url)}/offline`);
    return offline || new Response("offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(ASSETS);
  const hit = await cache.match(request);
  const refresh = fetch(request)
    .then((res) => {
      if (res.ok && res.type === "basic" && res.status === 200) cache.put(request, res.clone());
      return res;
    })
    .catch(() => undefined);
  if (hit) return hit;
  return (await refresh) || new Response("", { status: 504 });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // map tiles and anything external go straight to the network
  if (isPrivate(url)) return;
  if (request.headers.has("range")) return; // audio and video seek: let the server answer 206
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, url));
    return;
  }
  if (isAsset(url, request)) event.respondWith(staleWhileRevalidate(request));
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_URLS" || !Array.isArray(data.urls)) return;
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      const assets = await caches.open(ASSETS);
      for (const raw of data.urls.slice(0, 60)) {
        try {
          const url = new URL(raw, self.location.origin);
          if (url.origin !== self.location.origin || isPrivate(url)) continue;
          const res = await fetch(url.pathname + url.search, { credentials: "same-origin" });
          if (!res.ok) continue;
          const isPage = (res.headers.get("content-type") || "").includes("text/html");
          await (isPage ? pages : assets).put(url.pathname + url.search, res);
        } catch {
          /* skip what cannot be fetched */
        }
      }
    })(),
  );
});
