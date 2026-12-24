/// <reference lib="webworker" />
/**
 * The service worker: the whole app (its page, its code and its data) is kept on the device, so it
 * opens without waiting for the network, or without one at all.
 *
 * - When a version is installed it downloads what has changed: the files in /assets/ have a hash
 *   of their content in their name, so the ones that were already here are copied.
 * - Any page is the same HTML (scripts/html.ts), from here. The accounts (/api/) always go to the
 *   network, as if there were no service worker.
 * - The previous version is kept for the pages that are still open with it.
 */
export {}; // a module, with its own `self`
declare const self: ServiceWorkerGlobalScope;
/** Filled in by scripts/build.ts. */
declare const __VERSION__: string;
declare const __FILES__: { needed: string[]; later: string[] };

/** https://developer.mozilla.org/en-US/docs/Web/API/InstallEvent/addRoutes */
interface StaticRouting extends ExtendableEvent {
  addRoutes?(rules: { condition: { urlPattern: string }; source: "network" }[]): Promise<void>;
}

const PREFIX = "sinophile-";
const CACHE = PREFIX + __VERSION__;

/** Puts a file in this version's cache, from another version's if it can't have changed. */
async function keep(cache: Cache, url: string): Promise<void> {
  const fixed = url.startsWith("/assets/");
  const response =
    (fixed && (await caches.match(url))) || (await fetch(url, { cache: fixed ? "default" : "no-cache" }));
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  await cache.put(url, response);
}

self.addEventListener("install", (event) => {
  // The accounts' requests don't even have to wake this up (where browsers know how).
  void (event as StaticRouting)
    .addRoutes?.([{ condition: { urlPattern: "/api/*" }, source: "network" }])
    .catch(() => {});
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(__FILES__.needed.map((url) => keep(cache, url)));
      // What the app can do without: if it fails now, it's kept the first time it's used.
      await Promise.allSettled(__FILES__.later.map((url) => keep(cache, url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const previous = names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).at(-1);
      await Promise.all(
        names.filter((name) => name !== CACHE && name !== previous).map((name) => caches.delete(name)),
      );
      await self.clients.claim();
      for (const client of await self.clients.matchAll()) client.postMessage({ version: __VERSION__ });
    })(),
  );
});

async function answer(request: Request, key: string): Promise<Response> {
  const cache = await caches.open(CACHE);
  const kept = (await cache.match(key)) ?? (await caches.match(key));
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok && key.startsWith("/assets/")) await cache.put(key, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin) return;
  if (pathname.startsWith("/api/")) return;
  // Every page is the same document; what has an extension is a file.
  if (request.mode !== "navigate") event.respondWith(answer(request, pathname));
  else if (!pathname.includes(".")) event.respondWith(answer(request, "/"));
});
