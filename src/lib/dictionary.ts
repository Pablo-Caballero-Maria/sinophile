/**
 * Search over your vocabulary. Queries can be hanzi, pinyin (with or without tones/numbers) or
 * Spanish words. Pure functions.
 */
import { canonicalPinyin, stripTones } from "./pinyin.ts";
import { hasHan, normalizeLatin } from "./text.ts";
import type { VocabEntry } from "./types.ts";

/** A query, understood: hanzi, or else pinyin and words. */
interface Query {
  text: string;
  han: boolean;
  /** As pinyin: its letters and its tones. */
  letters: string;
  tones: string;
  /** As words of a meaning. */
  words: string;
}

function parseQuery(query: string): Query | null {
  const text = query.trim();
  if (!text) return null;
  const { letters, tones } = canonicalPinyin(text);
  return { text, han: hasHan(text), letters, tones: tones.join(), words: normalizeLatin(stripTones(text)) };
}

/* ───────────── relevance (0 = no match) ───────────── */

/** Of a headword for a query in hanzi. */
const hanziScore = (hanzi: string, query: string): number =>
  hanzi === query
    ? 100
    : hanzi.startsWith(query)
      ? 70 - hanzi.length
      : hanzi.includes(query)
        ? 50 - hanzi.length
        : 0;

/** Of a pinyin with the query's letters: tones, if given, are expected to match. */
const samePinyinScore = (pinyin: string, q: Query): number =>
  !q.tones || canonicalPinyin(pinyin).tones.join() === q.tones ? 95 : 60;
/** Of a pinyin that begins with the query's (which has at least two letters and no tones). */
const pinyinPrefixScore = (extraLetters: number): number => 55 - extraLetters;
const canBePinyinPrefix = (q: Query): boolean => q.letters.length >= 2 && !q.tones;

/** Of a meaning with the query as whole words: an exact gloss ("hola") ranks above longer definitions. */
const wholeWordScore = (exact: boolean, length: number): number =>
  exact ? 90 : 75 - Math.min(20, length / 10);
/** Of a meaning with a word that begins with the query (of at least three letters). */
const WORD_PREFIX_SCORE = 40;
const canBeWordPrefix = (q: Query): boolean => q.words.length >= 3;

/** Among equals, the shortest words first. */
const lengthPenalty = (hanzi: string): number => hanzi.length * 0.5;

/** The individual glosses of a meaning, normalised: "hola (saludo); buenas" → ["hola", "buenas"]. */
const glossesOf = (meaning: string): string[] =>
  meaning
    .split(/[;/,]/)
    .map((g) => normalizeLatin(g.replace(/\(.*?\)/g, "")))
    .filter(Boolean);

interface Indexed {
  entry: VocabEntry;
  /** toneless pinyin letters, no spaces */
  key: string;
  /** normalised meaning text, padded with spaces for whole-word search */
  meaning: string;
  /** normalised individual glosses */
  glosses: string[];
}
export type VocabIndex = Indexed[];

export const indexVocab = (vocab: readonly VocabEntry[]): VocabIndex =>
  vocab.map((entry) => ({
    entry,
    key: canonicalPinyin(entry.pinyin).letters,
    meaning: ` ${normalizeLatin(entry.es)} `,
    glosses: glossesOf(entry.es),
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

export function search(items: VocabIndex, query: string, limit = 40): VocabEntry[] {
  const q = parseQuery(query);
  if (!q) return [];
  return items
    .map((item) => ({ entry: item.entry, score: score(item, q) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((hit) => hit.entry);
}
