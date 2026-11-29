/// <reference lib="webworker" />
/**
 * The service worker (Serwist), built by src/app/serwist/[path]/route.ts into /serwist/sw.js and
 * registered by components/layout/ServiceWorker.tsx, so the app works without a connection:
 *
 * - at install it precaches the build's scripts, styles and fonts, the files in public/ (lesson
 *   exercises, stroke data, icons) and the offline page, and downloads every page (pages.ts);
 * - pages: network first, the cached copy when offline (any ?parameters share one copy);
 * - the API: always the network (guest mode works offline; an account's changes wait for the
 *   connection in lib/account/saver.ts);
 * - the dictionary (CC-CEDICT, 7 MB) is kept after its first download;
 * - the rest: Serwist's defaults for Next.js (static assets cache first, images and fonts
 *   stale-while-revalidate…);
 * - a Web Worker's script, wherever it comes from, keeps the URL it was asked for (requests.ts,
 *   withRequestUrl): Turbopack's workers read their configuration from it.
 */
import { defaultCache } from "@serwist/turbopack/worker";
import {
  CacheFirst,
  NetworkFirst,
  NetworkOnly,
  Serwist,
  StaleWhileRevalidate,
  type PrecacheEntry,
  type SerwistGlobalConfig,
  type SerwistPlugin,
} from "serwist";
import { OFFLINE_FALLBACK, OFFLINE_PAGES, PAGES_CACHE } from "./pages";
import { isApi, isDictionary, isDocument, isPage, isWorkerScript, withRequestUrl } from "./requests";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/** Gives a worker's script, cached or not, the URL it was asked for (requests.ts, withRequestUrl). */
const workerScripts: SerwistPlugin = {
  handlerWillRespond: async ({ request, response }) =>
    isWorkerScript({ request }) ? withRequestUrl(response) : response,
};

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: { plugins: [workerScripts] },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    { matcher: isApi, handler: new NetworkOnly() },
    {
      matcher: isPage,
      handler: new NetworkFirst({
        cacheName: PAGES_CACHE,
        networkTimeoutSeconds: 5,
        matchOptions: { ignoreSearch: true },
      }),
    },
    { matcher: isDictionary, handler: new StaleWhileRevalidate({ cacheName: "dictionary" }) },
    // Precached scripts go through the precache's plugin above; any other worker script, through this.
    { matcher: isWorkerScript, handler: new CacheFirst({ cacheName: "workers", plugins: [workerScripts] }) },
    ...defaultCache,
  ],
  fallbacks: { entries: [{ url: OFFLINE_FALLBACK, matcher: isDocument }] },
});

/** Downloads every page; one that fails (a flaky connection) is cached on its first visit instead. */
async function cachePages(): Promise<void> {
  const cache = await caches.open(PAGES_CACHE);
  await Promise.allSettled(OFFLINE_PAGES.map((page) => cache.add(page)));
}

self.addEventListener("install", (event) => event.waitUntil(cachePages()));
serwist.addEventListeners();
