/**
 * Downloads with a cache on disk (.cache/phrases/, ignored by git): a file is downloaded again only
 * when it is older than `maxAgeDays` (Infinity for versioned files that never change, like OPUS's).
 * Big files are streamed to disk; a download that fails is retried twice and leaves no half file.
 * The cache mirrors the URLs: .cache/phrases/<host>/<path>.
 */
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export class NotFoundError extends Error {
  constructor(url: string) {
    super(`${url}: HTTP 404`);
  }
}

export interface DownloadOptions {
  /** Days a cached copy stays valid (default 1). */
  maxAgeDays?: number;
  /** Per-attempt time limit (default 30 min: OPUS files are hundreds of MB). */
  timeoutMs?: number;
  attempts?: number;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Where a URL is cached: <dir>/<host>/<decoded path segments>. */
export function cachePath(dir: string, url: string): string {
  const { hostname, pathname, search } = new URL(url);
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((s) => decodeURIComponent(s).replace(/[\\/:*?"<>|]/g, "_"))
    .filter((s) => s !== "." && s !== "..");
  if (search) segments.push(`${segments.pop() ?? "index"}${encodeURIComponent(search)}`);
  return join(dir, hostname, ...segments);
}

async function isFresh(file: string, maxAgeDays: number): Promise<boolean> {
  try {
    const { mtimeMs } = await stat(file);
    return Date.now() - mtimeMs < maxAgeDays * 86_400_000;
  } catch {
    return false;
  }
}

export function makeDownloader(dir: string, fetchImpl: Fetch = fetch) {
  async function download(url: string, options: DownloadOptions = {}): Promise<string> {
    const { maxAgeDays = 1, timeoutMs = 30 * 60_000, attempts = 3 } = options;
    const file = cachePath(dir, url);
    if (await isFresh(file, maxAgeDays)) return file;
    await mkdir(dirname(file), { recursive: true });
    const partial = `${file}.part`;
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
        if (response.status === 404) throw new NotFoundError(url);
        if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`);
        await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
        await rename(partial, file);
        return file;
      } catch (error) {
        await rm(partial, { force: true });
        if (error instanceof NotFoundError || attempt >= attempts) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
  }

  async function fetchText(url: string, options: DownloadOptions = {}): Promise<string | null> {
    try {
      return await readFile(await download(url, { timeoutMs: 60_000, ...options }), "utf8");
    } catch (error) {
      if (error instanceof NotFoundError) return null;
      throw error;
    }
  }

  return { download, fetchText };
}
