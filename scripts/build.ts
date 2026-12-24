/**
 * Builds the site into .vercel/output, in the shape Vercel publishes as it is (its Build Output
 * API: https://vercel.com/docs/build-output-api/v3): the files of the CDN, the API's function and the
 * routes and headers. scripts/serve.ts serves the same directory on this computer.
 *
 *   static/index.html        the page, for every address (html.ts)
 *   static/assets/*          code and data, with a hash of their content in their names
 *   static/sw.js             the service worker, with the list of what it keeps
 *   functions/api.func/      the API (src/server/function.ts)
 *   config.json              routes and headers
 *
 * `npm run build` prepares the data first (prepare-data.ts).
 */
import { createHash } from "node:crypto";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { compile, optimize } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { build as esbuild, type BuildOptions } from "esbuild";
import type { PackUrls } from "../src/lib/data/packs.ts";
import { deploymentOptions, securityHeaders, type SecurityOptions } from "../src/lib/security-headers.ts";
import { STROKES_CDN } from "../src/lib/strokes-cdn.ts";
import { TRANSLATION_HOSTS } from "../src/lib/translation-hosts.ts";
import { PAGE_PATHS } from "../src/paths.ts";
import { MANIFEST, pageHtml, scriptHash } from "./html.ts";

const ROOT = resolve(import.meta.dirname, "..");
export const OUTPUT = join(ROOT, ".vercel/output");
const STATIC = join(OUTPUT, "static");
const PACKS = join(ROOT, "src/generated/packs");

/** What sinophile needs on top of the base security policy. */
const SITE_SECURITY: SecurityOptions = {
  extra: {
    // The translator (lib/translate.ts) and the strokes of characters out of the course (lib/strokes.ts).
    "connect-src": [...TRANSLATION_HOSTS, new URL(STROKES_CDN).origin],
    // Playing back what the learner just recorded (pronunciation exercises).
    "media-src": ["blob:"],
  },
  // Pronunciation exercises and dictation.
  allow: ["microphone"],
};

/** The browsers Tailwind 4 needs. */
const BROWSERS = ["chrome111", "safari16.4", "firefox128"];

const hashOf = (content: string | Uint8Array) =>
  createHash("sha256").update(content).digest("hex").slice(0, 12);

async function write(path: string, content: string | Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

/** Tailwind's styles for the classes in the code. */
async function styles(minify: boolean): Promise<string> {
  const base = join(ROOT, "src");
  const compiler = await compile(await readFile(join(base, "styles.css"), "utf8"), {
    base,
    onDependency: () => {},
  });
  const css = compiler.build(new Scanner({ sources: compiler.sources }).scan());
  return minify ? optimize(css, { minify: true }).code : css;
}

/** Copies the data to /assets/ and says where each file is. */
async function data(): Promise<PackUrls> {
  const files = await readdir(PACKS);
  const urls = await Promise.all(
    files.map(async (file) => {
      const content = await readFile(join(PACKS, file));
      const [name, extension] = file.split(".") as [string, string];
      const url = `/assets/${name}-${hashOf(content)}.${extension}`;
      await write(join(STATIC, url), content);
      return [name, url] as const;
    }),
  );
  return Object.fromEntries(urls) as unknown as PackUrls;
}

/** Bundles code for the browser into /assets/ and gives the URLs of the entries and of the rest. */
async function browserCode(
  entries: Record<string, string>,
  { minify, define }: { minify: boolean; define: Record<string, string> },
): Promise<{ urls: Record<string, string>; chunks: string[] }> {
  const { metafile } = await esbuild({
    absWorkingDir: ROOT,
    entryPoints: entries,
    outdir: join(STATIC, "assets"),
    entryNames: "[name]-[hash]",
    chunkNames: "[name]-[hash]",
    bundle: true,
    splitting: true,
    format: "esm",
    target: BROWSERS,
    minify,
    sourcemap: minify ? false : "inline",
    legalComments: "none",
    define: { "process.env.NODE_ENV": minify ? '"production"' : '"development"', ...define },
    metafile: true,
  });
  const urls: Record<string, string> = {};
  const chunks: string[] = [];
  for (const [path, { entryPoint }] of Object.entries(metafile.outputs)) {
    const url = `/${path.replace(".vercel/output/static/", "")}`;
    const name = Object.keys(entries).find((key) => entries[key] === entryPoint);
    if (name) urls[name] = url;
    else chunks.push(url);
  }
  return { urls, chunks };
}

/** The API, as one function. Better Auth is a part apart, loaded only by the requests to sign in or up. */
async function api(): Promise<void> {
  const directory = join(OUTPUT, "functions/api.func");
  const options: BuildOptions = {
    absWorkingDir: ROOT,
    entryPoints: { index: "src/server/function.ts" },
    outdir: directory,
    outExtension: { ".js": ".mjs" },
    bundle: true,
    splitting: true,
    platform: "node",
    format: "esm",
    target: "node24",
    minifySyntax: true,
    minifyWhitespace: true,
    legalComments: "none",
    // What the MongoDB driver only uses if it's installed.
    external: [
      "@aws-sdk/credential-providers",
      "@mongodb-js/zstd",
      "gcp-metadata",
      "kerberos",
      "mongodb-client-encryption",
      "snappy",
      "socks",
    ],
    // The parts that are CommonJS inside ask for Node's modules with `require`.
    banner: { js: 'import{createRequire}from"node:module";const require=createRequire(import.meta.url);' },
    logLevel: "error",
  };
  await esbuild(options);
  const config = {
    runtime: "nodejs24.x",
    handler: "index.mjs",
    launcherType: "Nodejs",
    regions: ["cdg1"], // next to the database
    supportsResponseStreaming: true,
  };
  await write(join(directory, ".vc-config.json"), JSON.stringify(config, null, 2));
}

/** Vercel's config.json: every page is the same file, the API is the function, and the headers of each thing. */
function routes(inlineScripts: readonly string[], dev: boolean): unknown {
  const security = securityHeaders({
    ...SITE_SECURITY,
    ...deploymentOptions(),
    inlineScripts: inlineScripts.map(scriptHash),
  });
  const pages = PAGE_PATHS.filter((path) => path !== "/").map((path) => path.slice(1));
  return {
    version: 3,
    routes: [
      {
        src: "/.*",
        headers: Object.fromEntries(security.map(({ key, value }) => [key, value])),
        continue: true,
      },
      {
        src: "/assets/.*",
        headers: { "Cache-Control": dev ? "no-store" : "public, max-age=31536000, immutable" },
        continue: true,
      },
      { src: "/api/.*", dest: "/api" },
      { src: `/(?:${pages.join("|")})/?`, dest: "/index.html" },
      // Then the files. Any other address: the app says that there's no such page.
      { handle: "error" },
      { src: "/.*", status: 404, dest: "/404.html" },
    ],
  };
}

export interface SiteOptions {
  /** For working on it: readable code, no service worker, and this script in the page. */
  dev?: { script: string };
}

/** Builds everything (the data must be ready in src/generated/). */
export async function buildSite({ dev }: SiteOptions = {}): Promise<void> {
  await rm(OUTPUT, { recursive: true, force: true });
  await mkdir(STATIC, { recursive: true });
  const minify = !dev;
  const [css, packs] = await Promise.all([
    styles(minify),
    data(),
    cp(join(ROOT, "public"), STATIC, { recursive: true }),
    api(),
  ]);
  const worker = await browserCode({ worker: "src/worker/dictionary.worker.ts" }, { minify, define: {} });
  const app = await browserCode(
    { app: "src/client.tsx" },
    {
      minify,
      define: {
        __PACK_URLS__: JSON.stringify(packs),
        __DICTIONARY_WORKER__: JSON.stringify(worker.urls.worker),
      },
    },
  );

  const page = { css, script: app.urls.app! };
  const version = dev ? undefined : hashOf(pageHtml(page).html);
  const { html, scripts } = pageHtml({ ...page, version, inline: dev?.script });
  await Promise.all([
    write(join(STATIC, "index.html"), html),
    write(join(STATIC, "404.html"), html),
    write(join(STATIC, "manifest.webmanifest"), JSON.stringify(MANIFEST)),
    write(join(OUTPUT, "config.json"), JSON.stringify(routes(scripts, Boolean(dev)), null, 2)),
  ]);
  if (dev) return;

  const { dictionary, ...needed } = packs;
  await esbuild({
    absWorkingDir: ROOT,
    entryPoints: { sw: "src/sw.ts" },
    outdir: STATIC,
    bundle: true,
    format: "iife",
    target: BROWSERS,
    minify: true,
    define: {
      __VERSION__: JSON.stringify(version),
      __FILES__: JSON.stringify({
        needed: ["/", ...Object.values(app.urls), ...Object.values(worker.urls), ...Object.values(needed)],
        later: [...app.chunks, dictionary, "/manifest.webmanifest", "/icon.svg", "/icon-192.png"],
      }),
    },
  });
}

if (import.meta.main) {
  const start = performance.now();
  await buildSite();
  console.log(`Sitio generado en .vercel/output (${((performance.now() - start) / 1000).toFixed(1)} s)`);
}
