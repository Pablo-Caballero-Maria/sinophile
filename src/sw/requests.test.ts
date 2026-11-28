import { describe, expect, it } from "vitest";
import { OFFLINE_FALLBACK, OFFLINE_PAGES } from "./pages";
import {
  isApi,
  isDictionary,
  isDocument,
  isPage,
  isWorkerScript,
  withRequestUrl,
  type RequestInfo,
} from "./requests";

const info = (path: string, mode = "cors", destination = "", sameOrigin = true): RequestInfo => ({
  url: new URL(path, "https://sinophile.vercel.app"),
  request: { mode: mode as RequestMode, destination: destination as RequestDestination },
  sameOrigin,
});

describe("service worker routing", () => {
  it("never caches the API (accounts, progress, Better Auth)", () => {
    expect(isApi(info("/api/account"))).toBe(true);
    expect(isApi(info("/api/auth/get-session"))).toBe(true);
    expect(isApi(info("/apis"))).toBe(false);
    expect(isApi(info("/api/account", "cors", "", false))).toBe(false);
  });

  it("treats navigations as pages, whatever their parameters", () => {
    expect(isPage(info("/leccion?id=3", "navigate", "document"))).toBe(true);
    expect(isPage(info("/_next/static/chunks/a.js", "no-cors", "script"))).toBe(false);
    expect(isPage(info("/", "navigate", "document", false))).toBe(false);
  });

  it("keeps the dictionary apart, and falls back only for documents", () => {
    expect(isDictionary(info("/data/cedict.json"))).toBe(true);
    expect(isDictionary(info("/data/exercises.json"))).toBe(false);
    expect(isDocument(info("/x", "navigate", "document"))).toBe(true);
    expect(isDocument(info("/x.png", "no-cors", "image"))).toBe(false);
  });

  it("gives a worker's script, even a cached one, the URL it was asked for (Turbopack's #params)", async () => {
    expect(isWorkerScript(info("/_next/static/chunks/turbopack-worker-1.js", "same-origin", "worker"))).toBe(
      true,
    );
    expect(isWorkerScript(info("/_next/static/chunks/a.js", "no-cors", "script"))).toBe(false);
    const cached = new Response("importScripts()", {
      status: 200,
      headers: { "Content-Type": "text/javascript", "X-Cache": "precache" },
    });
    Object.defineProperty(cached, "url", { value: "https://sinophile.vercel.app/_next/static/chunks/w.js" });
    const copy = withRequestUrl(cached);
    expect(copy.url).toBe("");
    expect(copy.status).toBe(200);
    expect(copy.headers.get("Content-Type")).toBe("text/javascript");
    expect(await copy.text()).toBe("importScripts()");
  });

  it("downloads every page of the app at install", () => {
    expect(OFFLINE_PAGES).toContain("/");
    expect(OFFLINE_PAGES).toContain("/sesion");
    expect(OFFLINE_PAGES).not.toContain(OFFLINE_FALLBACK);
  });
});
