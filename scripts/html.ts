/**
 * The page: the same HTML for every address, as the app draws the rest (src/client.tsx). With the
 * styles inside, it and one script are all there is to load before the first drawing.
 */
import { createHash } from "node:crypto";
import { THEME_COLORS } from "../src/lib/settings/theme.ts";

const TITLE = "sinophile · aprende chino";
const DESCRIPTION =
  "Practica tu vocabulario de chino mandarín con ejercicios al azar: leer, escribir hanzi, escuchar, hablar, traducir y pinyin, y un diccionario.";

/** Asks who is signed in while the app's code is still on its way (lib/account/client.ts). */
const ACCOUNT_SCRIPT = `(window.__account=fetch("/api/account",{cache:"no-store"})).catch(()=>{})`;

/** What the Content Security Policy needs to let the page's own inline scripts run. */
export const scriptHash = (script: string): string =>
  `'sha256-${createHash("sha256").update(script).digest("base64")}'`;

export interface PageOptions {
  css: string;
  /** The app's script. */
  script: string;
  /** Tells versions apart (lib/updates.ts); none in development. */
  version?: string;
  /** More inline scripts (development only). */
  inline?: string;
}

/** The page and the inline scripts it has. */
export function pageHtml({ css, script, version, inline }: PageOptions): { html: string; scripts: string[] } {
  const scripts = [ACCOUNT_SCRIPT, ...(inline ? [inline] : [])];
  // Chinese text always takes Simplified-Chinese glyphs; with reduced motion, animations and
  // transitions end at once.
  const body =
    "min-h-dvh touch-manipulation bg-bg text-fg antialiased [&_:lang(zh)]:font-hanzi " +
    "motion-reduce:**:[transition-duration:0.01ms]! motion-reduce:**:[animation-duration:0.01ms]!";
  const html = `<!doctype html>
<html lang="es" data-theme="light"${version ? ` data-version="${version}"` : ""} class="scheme-light dark:scheme-dark">
<head>
<meta charset="utf-8">
<script>${ACCOUNT_SCRIPT}</script>
<script type="module" src="${script}"></script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<meta name="application-name" content="sinophile">
<meta name="theme-color" content="${THEME_COLORS.light}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="sinophile">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<style>${css}</style>
</head>
<body class="${body}">
<div id="app"></div>
<noscript>sinophile necesita JavaScript.</noscript>
${inline ? `<script>${inline}</script>\n` : ""}</body>
</html>
`;
  return { html, scripts };
}

export const MANIFEST = {
  name: TITLE,
  short_name: "sinophile",
  description:
    "Vocabulario de chino mandarín: ejercicios al azar de lectura, escritura, escucha, habla, traducción y pinyin.",
  start_url: "/",
  display: "standalone",
  background_color: THEME_COLORS.light,
  theme_color: "#d93a3f",
  lang: "es",
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
  ],
};
