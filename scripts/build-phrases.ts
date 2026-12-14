/**
 * Collects real sentences for the practice's sentence exercises: from every source of
 * scripts/phrases/sources/ (Tatoeba, Wiktionary, Mnemosyne's 20,000 sentences and OpenSubtitles),
 * the ones made only of words of some vocab.json, into data/lección N/phrases.json (N: the lesson
 * of the sentence's newest word). Only what is collected is kept in the repository; the downloads
 * stay in .cache/phrases/ (ignored by git), so running it again is quick.
 *
 * A source that can't be downloaded doesn't stop the others: the phrases it gave before are kept,
 * and the run warns about it (in GitHub Actions, with an annotation, the job summary and the
 * `failed` output, which makes the workflow fail after committing the rest).
 *
 *   npm run phrases                        all the sources
 *   npm run phrases -- --only=tatoeba,…    some of them (the others keep their phrases)
 *
 * GitHub Actions runs it on every push to main (.github/workflows/frases.yml) and commits the result.
 */
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PHRASE_SOURCES, parseSource, type PhraseSourceId } from "../src/lib/phrases/sources.ts";
import { sanitizeLessons } from "../src/lib/data/validate.ts";
import { readDataDir } from "./data-files.ts";
import { makeDownloader } from "./phrases/download.ts";
import { asCandidates, readBlocklist, recordsOf, writePhraseFiles } from "./phrases/files.ts";
import { buildLexicon, phraseTokens } from "./phrases/lexicon.ts";
import { selectPhrases } from "./phrases/select.ts";
import { mnemosyne } from "./phrases/sources/mnemosyne.ts";
import { opensubtitles } from "./phrases/sources/opus.ts";
import { tatoeba } from "./phrases/sources/tatoeba.ts";
import { wiktionary } from "./phrases/sources/wiktionary.ts";
import type { Candidate, CollectContext, PhraseCollector } from "./phrases/types.ts";

/** In order of trust (see select.ts, SOURCE_ORDER). */
const COLLECTORS: readonly PhraseCollector[] = [tatoeba, wiktionary, mnemosyne, opensubtitles];
/** Most phrases per lesson: enough to practise, small enough to download with the app. */
const MAX_PER_LESSON = 400;
/** Most phrases per word of a lesson, so that the phrases of a lesson are varied. */
const MAX_PER_WORD = 20;

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const DATA = path("data");
const only = process.argv
  .find((arg) => arg.startsWith("--only="))
  ?.slice("--only=".length)
  .split(",");

const { lessons } = sanitizeLessons({
  lessons: readDataDir(DATA).lessons.map(({ folder, vocab }) => ({ folder, vocab })),
  ignored: [],
});
const lexicon = buildLexicon(lessons.flatMap((l) => l.words));
const ctx: CollectContext = {
  accept: (zh) => phraseTokens(zh, lexicon)?.join("") ?? null,
  words: [...lexicon.words.keys()],
  ...makeDownloader(path(".cache/phrases")),
  log: (message) => console.log(message),
};

interface Outcome {
  id: PhraseSourceId;
  /** Sentence pairs that only use known words; null when the source failed or wasn't run. */
  found: number | null;
  error?: string;
}

const candidates: Candidate[] = [];
const outcomes: Outcome[] = [];
for (const collector of COLLECTORS) {
  if (only && !only.includes(collector.id)) {
    outcomes.push({ id: collector.id, found: null });
    continue;
  }
  console.log(`⏳ ${collector.description}`);
  const started = Date.now();
  try {
    const found = await collector.collect(ctx);
    candidates.push(...found);
    outcomes.push({ id: collector.id, found: found.length });
    console.log(`✔ ${collector.id}: ${found.length} frases (${Math.round((Date.now() - started) / 1000)} s)`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    outcomes.push({ id: collector.id, found: null, error: message });
    console.log(`❌ ${collector.id}: ${message} (se mantienen sus frases anteriores)`);
  }
}

// The phrases of the sources that didn't run keep their place.
const kept = new Set<string>(outcomes.filter((o) => o.found === null).map((o) => o.id));
const previous = readDataDir(DATA)
  .lessons.flatMap((l) => recordsOf(l.phrases))
  .filter((p) => kept.has(parseSource(p.source)?.id ?? ""));
candidates.push(...asCandidates(previous));

const selection = selectPhrases(candidates, lessons, {
  blocklist: readBlocklist(DATA),
  maxPerLesson: MAX_PER_LESSON,
  maxPerWord: MAX_PER_WORD,
});
const written = writePhraseFiles(DATA, selection);

// Report.
const all = [...selection.values()].flat();
const perSource = (id: PhraseSourceId) => all.filter((p) => parseSource(p.source)?.id === id).length;
const failed = outcomes.filter((o) => o.error);
const lines = [
  `✔ ${all.length} frases: ` +
    lessons.map((l) => `lección ${l.number}: ${selection.get(l.folder)!.length}`).join(" · "),
  ...outcomes.map(
    (o) =>
      `   ${PHRASE_SOURCES[o.id].label}: ${perSource(o.id)} en total` +
      (o.found === null ? " (anteriores)" : ""),
  ),
  written.length ? `✔ Actualizados: ${written.join(", ")}` : "✔ Ningún phrases.json ha cambiado",
];
console.log(lines.join("\n"));

if (process.env.GITHUB_ACTIONS) {
  for (const o of failed)
    console.log(`::warning title=Frases: falló ${PHRASE_SOURCES[o.id].label}::${o.error}`);
  const summary = [
    "### Frases reales",
    "",
    "| Lección | Frases |",
    "| --- | ---: |",
    ...lessons.map((l) => `| ${l.number} | ${selection.get(l.folder)!.length} |`),
    "",
    "| Fuente | Frases | Estado |",
    "| --- | ---: | --- |",
    ...outcomes.map(
      (o) =>
        `| ${PHRASE_SOURCES[o.id].label} | ${perSource(o.id)} | ` +
        (o.error
          ? `❌ ${o.error.replaceAll("|", "\\|")} (se mantienen las anteriores)`
          : o.found === null
            ? "no se ha ejecutado"
            : "✔") +
        " |",
    ),
  ];
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join("\n") + "\n");
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `failed=${failed.map((o) => PHRASE_SOURCES[o.id].label).join(", ")}\n`,
    );
}
