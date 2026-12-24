/**
 * Search over your vocabulary (instant, Spanish) and CC-CEDICT (English glosses). Queries can be
 * hanzi, pinyin (with or without tones/numbers) or Spanish/English words.
 *
 * Pure functions: the page searches the vocabulary itself; CC-CEDICT's 108 000 entries are
 * searched by lib/cedict.ts, in a worker, with the same scores.
 */
import { canonicalPinyin, stripTones } from "./pinyin.ts";
import { hasHan, normalizeLatin } from "./text.ts";
import type { DictEntry, VocabEntry } from "./types.ts";

/** A query, understood: hanzi, or else pinyin and words. */
export interface Query {
  text: string;
  han: boolean;
  /** As pinyin: its letters and its tones. */
  letters: string;
  tones: string;
  /** As words of a meaning. */
  words: string;
}

export function parseQuery(query: string): Query | null {
  const text = query.trim();
  if (!text) return null;
  const { letters, tones } = canonicalPinyin(text);
  return { text, han: hasHan(text), letters, tones: tones.join(), words: normalizeLatin(stripTones(text)) };
}

/* ───────────── relevance (0 = no match) ───────────── */

/** Of a headword for a query in hanzi. */
export const hanziScore = (hanzi: string, query: string): number =>
  hanzi === query
    ? 100
    : hanzi.startsWith(query)
      ? 70 - hanzi.length
      : hanzi.includes(query)
        ? 50 - hanzi.length
        : 0;

/** Of a pinyin with the query's letters: tones, if given, are expected to match. */
export const samePinyinScore = (pinyin: string, q: Query): number =>
  !q.tones || canonicalPinyin(pinyin).tones.join() === q.tones ? 95 : 60;
/** Of a pinyin that begins with the query's (which has at least two letters and no tones). */
export const pinyinPrefixScore = (extraLetters: number): number => 55 - extraLetters;
export const canBePinyinPrefix = (q: Query): boolean => q.letters.length >= 2 && !q.tones;

/** Of a meaning with the query as whole words: an exact gloss ("hello") ranks above longer definitions. */
export const wholeWordScore = (exact: boolean, length: number): number =>
  exact ? 90 : 75 - Math.min(20, length / 10);
/** Of a meaning with a word that begins with the query (of at least three letters). */
export const WORD_PREFIX_SCORE = 40;
export const canBeWordPrefix = (q: Query): boolean => q.words.length >= 3;

/** Among equals, the shortest words first. */
export const lengthPenalty = (hanzi: string): number => hanzi.length * 0.5;

/** The individual glosses of a meaning, normalised: "hello (greeting); hi" → ["hello", "hi"]. */
export const glossesOf = (meaning: string): string[] =>
  meaning
    .split(/[;/,]/)
    .map((g) => normalizeLatin(g.replace(/\(.*?\)/g, "")))
    .filter(Boolean);

/* ───────────── your vocabulary ───────────── */

interface Indexed {
  entry: DictEntry;
  /** toneless pinyin letters, no spaces */
  key: string;
  /** normalised meaning text, padded with spaces for whole-word search */
  meaning: string;
  /** normalised individual glosses ("hello; hi" -> ["hello", "hi"]) */
  glosses: string[];
}
export type VocabIndex = Indexed[];

export const indexVocab = (vocab: readonly VocabEntry[]): VocabIndex =>
  vocab.map(({ id, hanzi, pinyin, es }) => ({
    entry: { hanzi, pinyin, meaning: es, source: "vocab", id },
    key: canonicalPinyin(pinyin).letters,
    meaning: ` ${normalizeLatin(es)} `,
    glosses: glossesOf(es),
  }));

function score({ entry, key, meaning, glosses }: Indexed, q: Query): number {
  if (q.han) return hanziScore(entry.hanzi, q.text);
  let best = 0;
  if (q.letters && key === q.letters) best = samePinyinScore(entry.pinyin, q);
  else if (canBePinyinPrefix(q) && key.startsWith(q.letters))
    best = pinyinPrefixScore(key.length - q.letters.length);
  if (q.words) {
    if (meaning.includes(` ${q.words} `))
      best = Math.max(best, wholeWordScore(glosses.includes(q.words), meaning.length));
    else if (canBeWordPrefix(q) && meaning.includes(` ${q.words}`)) best = Math.max(best, WORD_PREFIX_SCORE);
  }
  return best ? best - lengthPenalty(entry.hanzi) : 0;
}

export function search(items: VocabIndex, query: string, limit = 40): DictEntry[] {
  const q = parseQuery(query);
  if (!q) return [];
  return items
    .map((item) => ({ entry: item.entry, score: score(item, q) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((hit) => hit.entry);
}
