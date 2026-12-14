/**
 * From the sentence pairs of every source to the phrases.json of each lesson: only sentences made
 * of vocabulary words (lexicon.ts), each once (a sentence several sources have keeps one
 * translation: the Spanish one if any, else the English one, from the most trusted source), in the
 * lesson of its newest word, varied (one of the phrases that only differ in the persons or the
 * particles, and a few for each word), sorted by pinyin so that a new phrase is one new line in the
 * diff.
 */
import { parseSource, type PhraseSourceId } from "../../src/lib/phrases/sources.ts";
import { normalizeZh } from "../../src/lib/text.ts";
import type { Lesson } from "../../src/lib/types.ts";
import { stripTones } from "../../src/lib/pinyin.ts";
import { buildLexicon, phraseTokens, PUNCTUATION } from "./lexicon.ts";
import { phrasePinyin } from "./pinyin.ts";
import { cleanTranslation } from "./translation.ts";
import type { Candidate } from "./types.ts";

/** One phrase as phrases.json stores it: a Spanish translation or, failing that, an English one. */
export interface PhraseRecord {
  zh: string[];
  pinyin: string;
  es?: string;
  en?: string;
  source: string;
}

/** Sources from the most trusted to the least (subtitles are often loose translations). */
export const SOURCE_ORDER: readonly PhraseSourceId[] = [
  "tatoeba",
  "wiktionary",
  "mnemosyne",
  "opensubtitles",
];

export interface SelectOptions {
  /** Sentences never to include (data/phrases-blocklist.txt), as normalizeZh writes them. */
  blocklist?: ReadonlySet<string>;
  /** Most phrases a lesson keeps (the most trusted sources first). */
  maxPerLesson?: number;
  /**
   * Most phrases for each word of a lesson: a phrase is only kept if one of the lesson's words in it
   * has fewer, so that one word (说 in 你说什么？, 他说什么？…) doesn't fill the lesson.
   */
  maxPerWord?: number;
}

/**
 * Words that alone don't make two phrases different to practise. 你在说什么？, 他在说什么啊？ and
 * 他们说什么了？ are the same phrase for the practice (说 + 什么), and so are 他不是我朋友。 and
 * 我们不是朋友。: a lesson keeps one of them. The persons never count; 这, 那 and the particles count
 * in their own lesson (了 and 过 in lesson 10).
 */
const PERSONS: ReadonlySet<string> = new Set([
  "我",
  "你",
  "您",
  "他",
  "她",
  "它",
  "我们",
  "你们",
  "他们",
  "她们",
  "它们",
]);
const FILLERS: ReadonlySet<string> = new Set([
  ...["这", "那", "这个", "那个", "这些", "那些"],
  ...["的", "了", "过", "吗", "吧", "啊", "呢", "是", "在", "也", "都", "还", "很"],
]);

/** What tells a phrase apart from the others of its lesson: its other words, in any order. */
export const similarityKey = (words: readonly string[], own: ReadonlySet<string>): string =>
  [...new Set(words.filter((w) => !PERSONS.has(w) && (own.has(w) || !FILLERS.has(w))))].sort().join(" ");

/** The length the selection prefers, in characters: a whole sentence that still fits a flashcard. */
const IDEAL_LENGTH = 10;

interface Option {
  tokens: string[];
  lang: "es" | "en";
  text: string;
  source: string;
  rank: number;
  score: number;
}

const rankOf = (source: string) => {
  const id = parseSource(source)?.id;
  const rank = id ? SOURCE_ORDER.indexOf(id) : -1;
  return rank < 0 ? SOURCE_ORDER.length : rank;
};

/** Spanish before English, then the most trusted source (and score), then the shortest translation. */
const byPreference = (a: Option, b: Option) =>
  (a.lang === b.lang ? 0 : a.lang === "es" ? -1 : 1) ||
  a.rank - b.rank ||
  b.score - a.score ||
  a.text.length - b.text.length ||
  (a.text < b.text ? -1 : a.text > b.text ? 1 : 0);

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** The order of phrases.json: by pinyin (without tones), then by hanzi. */
const sortKey = (r: PhraseRecord) => `${stripTones(r.pinyin).toLowerCase()}\u0000${r.zh.join("")}`;

/** The phrases of each lesson folder (every lesson has an entry, maybe empty). */
export function selectPhrases(
  candidates: Iterable<Candidate>,
  lessons: readonly Lesson[],
  { blocklist = new Set(), maxPerLesson = Infinity, maxPerWord = Infinity }: SelectOptions = {},
): Map<string, PhraseRecord[]> {
  const lexicon = buildLexicon(lessons.flatMap((l) => l.words));
  const lessonNumber = new Map(lessons.map((l) => [l.id, l.number]));
  const groups = new Map<string, Option[]>();
  for (const candidate of candidates) {
    const tokens = phraseTokens(candidate.zh, lexicon);
    if (!tokens) continue;
    const key = normalizeZh(tokens.join(""));
    if (blocklist.has(key)) continue;
    for (const lang of ["es", "en"] as const) {
      const text = candidate[lang] && cleanTranslation(candidate[lang]);
      if (!text) continue;
      const options = groups.get(key) ?? [];
      options.push({
        tokens,
        lang,
        text,
        source: candidate.source,
        rank: rankOf(candidate.source),
        score: candidate.score ?? 0,
      });
      groups.set(key, options);
    }
  }

  const byLesson = new Map<number, { record: PhraseRecord; rank: number; score: number; length: number }[]>(
    lessons.map((l) => [l.number, []]),
  );
  for (const options of groups.values()) {
    const best = options.sort(byPreference)[0]!;
    const words = best.tokens.filter((t) => !PUNCTUATION.has(t));
    const lesson = Math.max(...words.map((t) => lessonNumber.get(lexicon.words.get(t)!.lesson)!));
    const record: PhraseRecord = {
      zh: best.tokens,
      pinyin: phrasePinyin(best.tokens, lexicon),
      [best.lang]: best.text,
      source: best.source,
    };
    byLesson.get(lesson)!.push({ record, rank: best.rank, score: best.score, length: words.join("").length });
  }

  return new Map(
    lessons.map((lesson) => {
      const own = new Set(lesson.words.map((w) => w.hanzi));
      const kept: PhraseRecord[] = [];
      const keys = new Set<string>();
      const uses = new Map<string, number>();
      // The most trusted sources first, then sentences of about IDEAL_LENGTH characters and, within
      // a source, the surest pairs. A phrase like one already kept, or whose words of the lesson
      // have all reached maxPerWord, is left out.
      const candidates = byLesson
        .get(lesson.number)!
        .sort(
          (a, b) =>
            a.rank - b.rank ||
            Math.abs(a.length - IDEAL_LENGTH) - Math.abs(b.length - IDEAL_LENGTH) ||
            b.score - a.score ||
            compare(sortKey(a.record), sortKey(b.record)),
        );
      for (const { record } of candidates) {
        if (kept.length >= maxPerLesson) break;
        const words = record.zh.filter((t) => !PUNCTUATION.has(t));
        const mine = [...new Set(words.filter((w) => own.has(w)))];
        const key = similarityKey(words, own);
        if (keys.has(key) || mine.every((w) => (uses.get(w) ?? 0) >= maxPerWord)) continue;
        keys.add(key);
        for (const w of mine) uses.set(w, (uses.get(w) ?? 0) + 1);
        kept.push(record);
      }
      return [lesson.folder, kept.sort((a, b) => compare(sortKey(a), sortKey(b)))];
    }),
  );
}
