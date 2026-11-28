/**
 * Which sentences only use known words: the vocabulary as a lexicon, the clean-up of a sentence as
 * the sources write it (half-width punctuation, missing final stop…) and its segmentation into
 * vocabulary words. A sentence is accepted when it can be covered entirely by vocabulary words
 * (with the fewest words, so 中国人 is one word and not 中国 + 人) plus punctuation.
 */
import type { VocabEntry } from "../../src/lib/types.ts";

export interface Lexicon {
  /** Vocabulary words by hanzi (the first entry wins when two share it). */
  words: ReadonlyMap<string, VocabEntry>;
  /** Every character of the vocabulary, for the quick check of each line. */
  chars: ReadonlySet<string>;
  /** Length of the longest word, in characters. */
  maxLength: number;
}

/** Punctuation a phrase may have; anything else (Latin letters, digits, symbols) rules it out. */
export const PUNCTUATION: ReadonlySet<string> = new Set("，。！？、：；“”‘’《》（）…");
/** Punctuation that can end a phrase. */
const FINAL = new Set("。！？…”’）");
/** Punctuation that can open one. */
const OPENING = new Set("“‘《（");
/** Half-width and other variants, as Chinese punctuation. */
const FULL_WIDTH: Record<string, string> = {
  ",": "，",
  "﹐": "，",
  ".": "。",
  "．": "。",
  "?": "？",
  "!": "！",
  ":": "：",
  ";": "；",
  "(": "（",
  ")": "）",
  "「": "“",
  "」": "”",
  "『": "“",
  "』": "”",
};
/** Fewer words is not a sentence (你好。 is just a word). */
export const MIN_WORDS = 2;
/** More characters makes a flashcard hard to read. */
export const MAX_CHARS = 24;

const HAN = /\p{Script=Han}/u;

export function buildLexicon(vocab: readonly VocabEntry[]): Lexicon {
  const words = new Map<string, VocabEntry>();
  for (const word of vocab) if (!words.has(word.hanzi)) words.set(word.hanzi, word);
  const chars = new Set([...words.keys()].flatMap((hanzi) => [...hanzi]));
  const maxLength = Math.max(0, ...[...words.keys()].map((hanzi) => [...hanzi].length));
  return { words, chars, maxLength };
}

/** Quick test for every line of a corpus: false when the text has a character no word has. */
export function mayMatch(text: string, lexicon: Lexicon): boolean {
  for (const char of text) {
    if (HAN.test(char) ? !lexicon.chars.has(char) : /[\p{L}\p{N}]/u.test(char)) return false;
  }
  return true;
}

/**
 * The sentence as phrases.json writes it, or null when it has something a phrase can't: Chinese
 * punctuation (also for the half-width one), one "…" for any ellipsis, no spaces, one mark where
 * there were several in a row ("。，" → "。"), and a final 。 (？ after 吗) when the source leaves it out.
 */
export function cleanChinese(text: string): string | null {
  let clean = text
    .normalize("NFC")
    .trim()
    .replace(/^[-－—–\s]+/, "")
    .replace(/\.{2,}|。{2,}|…+|⋯+/g, "…")
    .replace(/[,﹐.．?!:;()「」『』]/g, (c) => FULL_WIDTH[c]!)
    .replace(/\s+/g, "")
    .replace(/([，。！？、：；…])[，。！？、：；…]+/g, "$1")
    .replace(/([，。！？、：；…])([”’）]+)[，。！？、：；…]+/g, "$1$2");
  if (!clean || [...clean].some((c) => !HAN.test(c) && !PUNCTUATION.has(c))) return null;
  const first = [...clean][0]!;
  if (PUNCTUATION.has(first) && !OPENING.has(first)) return null;
  if (!FINAL.has([...clean].at(-1)!)) clean += /[吗呢]$/.test(clean) ? "？" : "。";
  return clean;
}

/**
 * Splits a clean sentence into vocabulary words and punctuation marks, with the fewest words (and
 * the longest first word when two splits tie); null when some part isn't a known word.
 */
export function segment(text: string, lexicon: Lexicon): string[] | null {
  const chars = [...text];
  // best[i]: the best split of chars[i…], computed from the end.
  const best: (string[] | null)[] = Array.from({ length: chars.length + 1 }, () => null);
  const words = (tokens: string[]) => tokens.filter((t) => !PUNCTUATION.has(t)).length;
  best[chars.length] = [];
  for (let i = chars.length - 1; i >= 0; i--) {
    if (PUNCTUATION.has(chars[i]!)) {
      best[i] = best[i + 1] && [chars[i]!, ...best[i + 1]!];
      continue;
    }
    for (let length = Math.min(lexicon.maxLength, chars.length - i); length >= 1; length--) {
      const word = chars.slice(i, i + length).join("");
      const rest = best[i + length];
      if (!rest || !lexicon.words.has(word)) continue;
      const split = [word, ...rest];
      if (!best[i] || words(split) < words(best[i]!)) best[i] = split;
    }
  }
  return best[0];
}

/**
 * A stammer rather than a sentence (subtitles have many): fewer than MIN_WORDS different words
 * (不，不，不), a word said twice in a row (朋友朋友) or a clause repeated (我不。我不。).
 */
export function isStammer(tokens: readonly string[]): boolean {
  if (new Set(tokens.filter((t) => !PUNCTUATION.has(t))).size < MIN_WORDS) return true;
  if (tokens.some((t, i) => !PUNCTUATION.has(t) && t === tokens[i + 1])) return true;
  const clauses = tokens
    .join(" ")
    .split(/\s*[，。！？、：；…“”‘’《》（）]\s*/)
    .filter(Boolean);
  return new Set(clauses).size < clauses.length;
}

/**
 * The words of a sentence if it is a phrase (known words only, MIN_WORDS to MAX_CHARS, not a
 * stammer), else null.
 */
export function phraseTokens(text: string, lexicon: Lexicon): string[] | null {
  if (!mayMatch(text, lexicon)) return null; // first, as it rules out almost every line of a corpus
  const clean = cleanChinese(text);
  if (!clean) return null;
  if ([...clean].filter((c) => HAN.test(c)).length > MAX_CHARS) return null;
  const tokens = segment(clean, lexicon);
  return tokens && !isStammer(tokens) ? tokens : null;
}
