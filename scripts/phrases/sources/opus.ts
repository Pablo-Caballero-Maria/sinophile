/**
 * OpenSubtitles from OPUS (https://opus.nlpl.eu), the Chinese–Spanish and Chinese–English subtitles
 * aligned line by line (moses format: a zip with one text file per language, line N of one is the
 * translation of line N of the other). The zips are big (≈470 MB and ≈580 MB) but versioned, so
 * they are downloaded once and kept in the cache.
 *
 * Subtitle lines are short and very repetitive (你好 appears thousands of times), so each Chinese
 * line keeps its most frequent translation, and only when that pair appears at least MIN_COUNT
 * times: a pair seen once is too often a misaligned line ("我很喜欢" → "¡Lavanda!"). How often it
 * appears is its score (the most frequent are kept first when a lesson has too many phrases).
 */
import { zipLines } from "../lines.ts";
import { cleanTranslation } from "../translation.ts";
import type { Candidate, CollectContext, PhraseCollector } from "../types.ts";

export interface OpusCorpus {
  corpus: string;
  version: string;
  /** The other language, besides Chinese (zh_CN). */
  lang: "es" | "en";
}

/** Times a Chinese line must appear with the same translation. */
export const MIN_COUNT = 3;
/** Shorter lines are too often a word that isn't the sum of its parts (上人 is not 上 + 人). */
export const MIN_CHARS = 3;

export const OPENSUBTITLES: readonly OpusCorpus[] = [
  { corpus: "OpenSubtitles", version: "v2024", lang: "es" },
  { corpus: "OpenSubtitles", version: "v2024", lang: "en" },
];

export const opusUrl = ({ corpus, version, lang }: OpusCorpus): string =>
  `https://object.pouta.csc.fi/OPUS-${corpus}/${version}/moses/${lang}-zh_CN.txt.zip`;

/** The file of `language` inside the zip of `corpus`: OpenSubtitles.es-zh_CN.zh_CN… */
export const opusEntry = ({ corpus, lang }: OpusCorpus, language: string): string =>
  `${corpus}.${lang}-zh_CN.${language}`;

/**
 * A subtitle line as a sentence: a leading speaker's dash is dropped and the spaces that separate
 * its clauses become commas. Null for a dialogue of two speakers on one line ("- 你好 - 你好"), a
 * line cut short or continued in the next one ("你是我…"), one with notes in brackets
 * ("（西班牙语）你们好", the language being spoken) and one shorter than MIN_CHARS.
 */
export function subtitleSentence(line: string): string | null {
  const text = line.trim().replace(/^[-–—]\s*/, "");
  if (/[-–—…⋯]|\.\.|[()（）[\]【】]/.test(text)) return null;
  if ((text.match(/\p{Script=Han}/gu)?.length ?? 0) < MIN_CHARS) return null;
  return text.replace(/\s+/g, "，");
}

/** The Chinese lines `accept` keeps, by line number (cleaned up). */
export async function matchingLines(
  lines: AsyncIterable<string>,
  accept: CollectContext["accept"],
): Promise<Map<number, string>> {
  const matches = new Map<number, string>();
  let n = 0;
  for await (const line of lines) {
    const sentence = subtitleSentence(line);
    const clean = sentence && accept(sentence);
    if (clean) matches.set(n, clean);
    n++;
  }
  return matches;
}

/**
 * For each matching Chinese line, its most frequent usable translation (then the shortest) and how
 * many times it appears, when that is at least `minCount`.
 */
export async function mostFrequentTranslations(
  lines: AsyncIterable<string>,
  matches: ReadonlyMap<number, string>,
  minCount = MIN_COUNT,
): Promise<Map<string, { text: string; count: number }>> {
  const counts = new Map<string, Map<string, number>>();
  let n = 0;
  for await (const line of lines) {
    const zh = matches.get(n++);
    const translation = zh && cleanTranslation(line);
    if (!zh || !translation) continue;
    const byText = counts.get(zh) ?? new Map<string, number>();
    byText.set(translation, (byText.get(translation) ?? 0) + 1);
    counts.set(zh, byText);
  }
  const best = new Map<string, { text: string; count: number }>();
  for (const [zh, byText] of counts) {
    const [[text, count]] = [...byText].sort(
      ([a, countA], [b, countB]) => countB - countA || a.length - b.length || a.localeCompare(b),
    ) as [[string, number]];
    if (count >= minCount) best.set(zh, { text, count });
  }
  return best;
}

export const opensubtitles: PhraseCollector = {
  id: "opensubtitles",
  description: "OpenSubtitles (OPUS): subtítulos chino-español y chino-inglés",
  async collect(ctx) {
    const found: Candidate[] = [];
    for (const corpus of OPENSUBTITLES) {
      const zip = await ctx.download(opusUrl(corpus), { maxAgeDays: Infinity });
      ctx.log(`  ${corpus.corpus} ${corpus.version} zh-${corpus.lang}: buscando frases…`);
      const matches = await matchingLines(zipLines(zip, opusEntry(corpus, "zh_CN")), ctx.accept);
      const translations = await mostFrequentTranslations(
        zipLines(zip, opusEntry(corpus, corpus.lang)),
        matches,
      );
      for (const [zh, { text, count }] of translations)
        found.push({ zh, [corpus.lang]: text, source: "opensubtitles", score: count });
    }
    return found;
  },
};
