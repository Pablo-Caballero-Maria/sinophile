/**
 * Serves the site of .vercel/output on this computer, as Vercel would: the routes and headers of its
 * config.json, its files and its function.
 *
 *   npm start               what `npm run build` left (`--port 3000`, `--hostname 127.0.0.1`)
 *   npm run dev             builds it (quicker, to be read) again on every change and reloads the page
 */
import { execFile } from "node:child_process";
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { gzip } from "node:zlib";
import { buildSite, OUTPUT } from "./build.ts";

const { values: options } = parseArgs({
  options: {
    dev: { type: "boolean", default: false },
    port: { type: "string", default: process.env.PORT ?? "3000" },
    hostname: { type: "string", default: "127.0.0.1" },
  },
});

interface Route {
  src?: string;
  dest?: string;
  status?: number;
  headers?: Record<string, string>;
  continue?: boolean;
  handle?: string;
}
type ApiHandler = (request: IncomingMessage, response: ServerResponse) => Promise<void>;
interface Site {
  routes: (Route & { matches: RegExp | null })[];
  api: ApiHandler;
}

async function load(): Promise<Site> {
  const { routes } = JSON.parse(await readFile(join(OUTPUT, "config.json"), "utf8")) as { routes: Route[] };
  // The query is another module each time, for the development server's rebuilds.
  const { href } = pathToFileURL(join(OUTPUT, "functions/api.func/index.mjs"));
  const api = (await import(`${href}?${Date.now()}`)) as { default: ApiHandler };
  return {
    routes: routes.map((route) => ({
      ...route,
      matches: route.src ? new RegExp(`^(?:${route.src})$`) : null,
    })),
    api: api.default,
  };
}

/** Each file, read and compressed once. */
type StaticFile = { content: Buffer; gzipped: Buffer | null };
const files = new Map<string, Promise<StaticFile | null>>();
const STATIC = join(OUTPUT, "static");

function fileAt(pathname: string): Promise<StaticFile | null> {
  const path = resolve(STATIC, `.${pathname === "/" ? "/index.html" : pathname}`);
  if (!path.startsWith(STATIC + sep)) return Promise.resolve(null);
  let file = files.get(path);
  if (!file) {
    file = readFile(path).then(
      async (content) => ({
        content,
        gzipped: /\.(html|js|json|txt|svg|webmanifest)$/.test(path) ? await promisify(gzip)(content) : null,
      }),
      () => null,
    );
    files.set(path, file);
  }
  return file;
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendFile(request: IncomingMessage, response: ServerResponse, pathname: string, file: StaticFile) {
  const compressed = file.gzipped && /\bgzip\b/.test(String(request.headers["accept-encoding"]));
  if (!response.hasHeader("Cache-Control"))
    response.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  response.setHeader("Content-Type", TYPES[extname(pathname) || ".html"] ?? "application/octet-stream");
  if (compressed) response.setHeader("Content-Encoding", "gzip");
  response.setHeader("Vary", "Accept-Encoding");
  response.end(request.method === "HEAD" ? undefined : compressed ? file.gzipped : file.content);
}

async function answer({ routes, api }: Site, request: IncomingMessage, response: ServerResponse) {
  let { pathname } = new URL(request.url ?? "/", "http://localhost");
  pathname = decodeURIComponent(pathname);
  for (const route of routes) {
    if (route.handle) {
      const file = await fileAt(pathname);
      if (file) return sendFile(request, response, pathname, file);
      continue;
    }
    if (!route.matches?.test(pathname)) continue;
    for (const [name, value] of Object.entries(route.headers ?? {})) response.setHeader(name, value);
    if (route.status) response.statusCode = route.status;
    if (route.dest === "/api") {
      // Vercel says who asks; here it's whoever connected (Better Auth counts the attempts of each).
      request.headers["x-forwarded-for"] = request.socket.remoteAddress ?? "127.0.0.1";
      return api(request, response);
    }
    if (route.dest) {
      const file = await fileAt(route.dest);
      if (file) return sendFile(request, response, route.dest, file);
    }
    if (!route.continue) break;
  }
  response.statusCode = 404;
  response.end();
}

/* ───────────── development ───────────── */

/** Pages open in development, waiting to be told that there's a new build. */
const open = new Set<ServerResponse>();
const RELOAD = "/__reload";
const DEV_SCRIPT = `new EventSource("${RELOAD}").onmessage=()=>location.reload();navigator.serviceWorker?.getRegistrations().then(all=>all.forEach(one=>one.unregister()))`;

async function rebuild(): Promise<void> {
  const { stdout } = await promisify(execFile)(process.execPath, [
    join(import.meta.dirname, "prepare-data.ts"),
  ]);
  process.stdout.write(stdout);
  await buildSite({ dev: { script: DEV_SCRIPT } });
  files.clear();
}

function rebuildOnChanges(use: (site: Site) => void): void {
  let timer: NodeJS.Timeout | undefined;
  const changed = (_event: string, file: string | null) => {
    if (file?.startsWith("generated")) return; // written by the build itself
    clearTimeout(timer);
    timer = setTimeout(() => {
      rebuild()
        .then(load)
        .then((site) => {
          use(site);
          for (const page of open) page.write("data: reload\n\n");
          console.log(`↻ ${file ?? ""}`);
        })
        .catch((error: unknown) => console.error(error));
    }, 50);
  };
  for (const directory of ["src", "data", "public"])
    watch(join(import.meta.dirname, "..", directory), { recursive: true }, changed);
}

/* ───────────── start ───────────── */

if (options.dev) await rebuild();
let site = await load();
if (options.dev) rebuildOnChanges((next) => (site = next));

createServer((request, response) => {
  if (options.dev && request.url === RELOAD) {
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
    response.write("retry: 300\n\n");
    open.add(response);
    request.on("close", () => open.delete(response));
    return;
  }
  answer(site, request, response).catch((error: unknown) => {
    console.error(error);
    response.statusCode = 500;
    response.end();
  });
}).listen(Number(options.port), options.hostname, () =>
  console.log(`sinophile en http://${options.hostname}:${options.port}${options.dev ? " (desarrollo)" : ""}`),
);
