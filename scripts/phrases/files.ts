/**
 * The files of the phrases: each lesson's phrases.json (one phrase per line, so a new phrase is one
 * new line in the diff) and data/phrases-blocklist.txt, the sentences never to collect (one per
 * line; "#" starts a comment).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeZh } from "../../src/lib/text.ts";
import type { PhraseRecord } from "./select.ts";
import type { Candidate } from "./types.ts";

export const BLOCKLIST_FILE = "phrases-blocklist.txt";

const ABOUT =
  "Frases reales que solo usan palabras del vocabulario hasta esta lección (la más nueva, de esta). " +
  "Las recoge npm run phrases (scripts/build-phrases.ts) en cada push a main: no las edites a mano; " +
  `para quitar una, añádela a data/${BLOCKLIST_FILE}.`;

/** The text of a phrases.json. */
export function phrasesFileText(phrases: readonly PhraseRecord[]): string {
  const body = phrases.map((p) => `    ${JSON.stringify(p)}`).join(",\n");
  const list = phrases.length ? `[\n${body}\n  ]` : "[]";
  return `{\n  "version": 1,\n  "about": ${JSON.stringify(ABOUT)},\n  "phrases": ${list}\n}\n`;
}

const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/** The phrases of a parsed phrases.json that look right (the app validates them in detail). */
export function recordsOf(file: unknown): PhraseRecord[] {
  const phrases = (file as { phrases?: unknown } | null)?.phrases;
  if (!Array.isArray(phrases)) return [];
  return phrases.filter(
    (p): p is PhraseRecord =>
      typeof p === "object" &&
      p !== null &&
      Array.isArray(p.zh) &&
      p.zh.every(isText) &&
      isText(p.source) &&
      (isText(p.es) || isText(p.en)),
  );
}

/** Phrases collected before, as candidates again (for a source that couldn't be downloaded now). */
export const asCandidates = (records: readonly PhraseRecord[]): Candidate[] =>
  records.map(({ zh, es, en, source }) => ({ zh: zh.join(""), es, en, source }));

/** The blocklist's sentences, as normalizeZh writes them. */
export function readBlocklist(dataDir: string): Set<string> {
  const file = join(dataDir, BLOCKLIST_FILE);
  if (!existsSync(file)) return new Set();
  return new Set(
    readFileSync(file, "utf8")
      .split("\n")
      .map((line) => normalizeZh(line.replace(/#.*/, "")))
      .filter(Boolean),
  );
}

/** Writes each lesson's phrases.json, when it changes; returns the files written. */
export function writePhraseFiles(dataDir: string, byFolder: ReadonlyMap<string, PhraseRecord[]>): string[] {
  const written: string[] = [];
  for (const [folder, phrases] of byFolder) {
    const file = join(dataDir, folder, "phrases.json");
    const text = phrasesFileText(phrases);
    if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
    writeFileSync(file, text);
    written.push(`${folder}/phrases.json`);
  }
  return written;
}
