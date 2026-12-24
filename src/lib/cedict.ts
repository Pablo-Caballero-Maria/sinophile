/**
 * CC-CEDICT, searched where it lies: its file (packs/dictionary.txt) is three columns of lines, the
 * headwords, their pinyin and their meanings. Nothing is parsed into objects: two of the columns
 * are gone through once, byte by byte, to have them as they're searched (letters without tones,
 * words without accents or punctuation), and each search is then a few calls to `indexOf`, which
 * the browser runs over the 108 000 entries in a couple of milliseconds. Only the entries that are shown are read.
 *
 * Runs in a worker (src/worker/dictionary.worker.ts). The scores are those of lib/dictionary.ts.
 */
import {
  canBePinyinPrefix,
  canBeWordPrefix,
  glossesOf,
  hanziScore,
  lengthPenalty,
  parseQuery,
  pinyinPrefixScore,
  samePinyinScore,
  wholeWordScore,
  WORD_PREFIX_SCORE,
  type Query,
} from "./dictionary.ts";
import { canonicalPinyin } from "./pinyin.ts";
import { normalizeLatin } from "./text.ts";
import type { DictEntry } from "./types.ts";

const NEWLINE = 10;
const SPACE = 32;
/** Stands for any letter that isn't a-z (a hanzi in a meaning): it separates nothing. */
const LETTER = 127;

/** How each character is searched: a letter or digit, SPACE, LETTER, or 0 when it isn't there at all. */
function normalizer(normalize: (char: string) => string) {
  const known = new Uint8Array(0x10000);
  return (code: number): number => {
    if (code >= 0x3400 && code < 0xa000) return LETTER; // hanzi
    let as = known[code]!;
    if (!as) {
      const char = String.fromCharCode(code);
      const result = normalize(char);
      as =
        1 +
        (result === ""
          ? 0
          : result === " "
            ? SPACE
            : /^[a-z0-9]$/.test(result)
              ? result.charCodeAt(0)
              : LETTER);
      known[code] = as;
    }
    return as - 1;
  };
}

/** As normalizeLatin does with a whole text. */
const wordCharacter = normalizer((char) => (/\p{M}/u.test(char) ? "" : normalizeLatin(char) || " "));
/** As canonicalPinyin does. */
const pinyinCharacter = normalizer((char) => canonicalPinyin(char).letters);

const utf8 = new TextDecoder();

/** Which line a position is in: `starts` has where each begins. */
function lineAt(starts: Uint32Array, position: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle]! <= position) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** The positions of `needle` in `text`. */
function* occurrences(text: string, needle: string): Generator<number> {
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) yield at;
}

export class Cedict {
  readonly size: number;
  private readonly bytes: Uint8Array;
  /** The headwords, each between two newlines, and where each begins. */
  private readonly hanzi: string;
  private readonly hanziAt: Uint32Array;
  /** The same with the pinyin: only its letters. */
  private readonly letters: string;
  private readonly lettersAt: Uint32Array;
  /** The same with the meanings: only words, each between two spaces. */
  private readonly words: string;
  private readonly wordsAt: Uint32Array;
  /** Bit per character of `words`: it's a space where a gloss may begin or end (a separator, a parenthesis). */
  private readonly edges: Uint8Array;
  /** Where the pinyin and the meaning of each entry begin in the file. */
  private readonly pinyinBytes: Uint32Array;
  private readonly meaningBytes: Uint32Array;

  constructor(file: ArrayBuffer | Uint8Array) {
    const bytes = file instanceof Uint8Array ? file : new Uint8Array(file);
    const pinyinFrom = bytes.indexOf(0) + 1;
    const meaningsFrom = bytes.indexOf(0, pinyinFrom) + 1;
    if (!pinyinFrom || !meaningsFrom) throw new Error("dictionary.txt: columns expected");
    this.bytes = bytes;

    this.hanzi = `\n${utf8.decode(bytes.subarray(0, pinyinFrom - 1))}\n`;
    let size = 0;
    for (let at = 0; (at = this.hanzi.indexOf("\n", at + 1)) >= 0;) size++;
    this.size = size;
    this.hanziAt = new Uint32Array(size + 1);
    for (let line = 0, at = 1; line <= size; line++, at = this.hanzi.indexOf("\n", at) + 1)
      this.hanziAt[line] = at;

    // The letters of the pinyin.
    let out = new Uint8Array(meaningsFrom - pinyinFrom + 2);
    let length = 0;
    this.lettersAt = new Uint32Array(size + 1);
    this.pinyinBytes = new Uint32Array(size + 1);
    out[length++] = NEWLINE;
    for (let line = 0, from = pinyinFrom; line < size; line++) {
      let to = bytes.indexOf(line === size - 1 ? 0 : NEWLINE, from);
      if (to < 0) to = meaningsFrom - 1;
      this.lettersAt[line] = length;
      this.pinyinBytes[line] = from;
      for (let i = from; i < to;) {
        const byte = bytes[i++]!;
        let as: number;
        if (byte >= 97 && byte <= 122) as = byte;
        else if (byte < 0x80) as = pinyinCharacter(byte);
        else if (byte < 0xe0) as = pinyinCharacter(((byte & 0x1f) << 6) | (bytes[i++]! & 0x3f));
        else {
          i += byte < 0xf0 ? 2 : 3;
          as = 0;
        }
        if (as) out[length++] = as;
      }
      out[length++] = NEWLINE;
      from = to + 1;
    }
    this.lettersAt[size] = length;
    this.pinyinBytes[size] = meaningsFrom;
    this.letters = utf8.decode(out.subarray(0, length));

    // The words of the meanings. (Written for speed: it goes through four million characters.)
    out = new Uint8Array(bytes.length - meaningsFrom + size * 2 + 2);
    length = 0;
    const edges = new Uint8Array((out.length >> 3) + 1);
    this.wordsAt = new Uint32Array(size + 1);
    this.meaningBytes = new Uint32Array(size + 1);
    const ascii = Uint8Array.from({ length: 0x80 }, (_, code) => wordCharacter(code));
    const total = bytes.length;
    for (let line = 0, i = meaningsFrom; line < size; line++) {
      out[length++] = NEWLINE;
      this.wordsAt[line] = length;
      this.meaningBytes[line] = i;
      out[length++] = SPACE;
      let edge = true;
      let spaced = true;
      for (let byte; i < total && (byte = bytes[i++]!) !== NEWLINE;) {
        let as: number;
        let units = 1;
        if (byte < 0x80) {
          as = ascii[byte]!;
          // ; / , ( )
          if (as === SPACE && (byte === 59 || byte === 47 || byte === 44 || byte === 40 || byte === 41))
            edge = true;
        } else if (byte < 0xe0) as = wordCharacter(((byte & 0x1f) << 6) | (bytes[i++]! & 0x3f));
        else if (byte < 0xf0)
          as = wordCharacter(((byte & 0xf) << 12) | ((bytes[i++]! & 0x3f) << 6) | (bytes[i++]! & 0x3f));
        else {
          // Beyond the first 65 536 characters there are only rare hanzi: two units each.
          i += 3;
          as = LETTER;
          units = 2;
        }
        if (as === SPACE) {
          if (!spaced) out[length++] = SPACE;
          spaced = true;
        } else if (as) {
          if (edge) {
            edges[(length - 1) >> 3]! |= 1 << ((length - 1) & 7);
            edge = false;
          }
          spaced = false;
          out[length++] = as;
          if (units === 2) out[length++] = as;
        }
      }
      if (!spaced || length - 1 === this.wordsAt[line]) out[length++] = SPACE;
      edges[(length - 1) >> 3]! |= 1 << ((length - 1) & 7);
    }
    out[length++] = NEWLINE;
    this.wordsAt[size] = length;
    this.meaningBytes[size] = total + 1;
    this.words = utf8.decode(out.subarray(0, length));
    this.edges = edges;
  }

  private headword = (line: number) => this.hanzi.slice(this.hanziAt[line]!, this.hanziAt[line + 1]! - 1);
  private text = (starts: Uint32Array, line: number) =>
    utf8.decode(this.bytes.subarray(starts[line]!, starts[line + 1]! - 1));
  private entry = (line: number): DictEntry => ({
    hanzi: this.headword(line),
    pinyin: this.text(this.pinyinBytes, line),
    meaning: this.text(this.meaningBytes, line),
    source: "cedict",
  });
  private isEdge = (at: number) => (this.edges[at >> 3]! >> (at & 7)) & 1;

  /** The entries of exactly this headword. */
  define(hanzi: string): DictEntry[] {
    if (!hanzi || hanzi.includes("\n")) return [];
    return [...occurrences(this.hanzi, `\n${hanzi}\n`)].map((at) => this.entry(lineAt(this.hanziAt, at + 1)));
  }

  /** The entries that best match a query. */
  search(query: string, limit = 40): DictEntry[] {
    const q = parseQuery(query);
    if (!q || q.text.includes("\n")) return [];
    const scores = q.han ? this.byHanzi(q) : this.byPinyinAndMeaning(q);
    // The best ones, in order: only a better one than the last of them is worth placing.
    const best: { line: number; score: number }[] = [];
    for (const [line, score] of scores) {
      if (best.length === limit && score < best[limit - 1]!.score) continue;
      let at = best.length;
      while (
        at > 0 &&
        (best[at - 1]!.score < score || (best[at - 1]!.score === score && best[at - 1]!.line > line))
      )
        at--;
      best.splice(at, 0, { line, score });
      if (best.length > limit) best.pop();
    }
    return best.map(({ line }) => this.entry(line));
  }

  private byHanzi(q: Query): Map<number, number> {
    const scores = new Map<number, number>();
    for (const at of occurrences(this.hanzi, q.text)) {
      const line = lineAt(this.hanziAt, at);
      if (!scores.has(line)) scores.set(line, hanziScore(this.headword(line), q.text));
    }
    return scores;
  }

  private byPinyinAndMeaning(q: Query): Map<number, number> {
    const scores = new Map<number, number>();
    const add = (line: number, score: number) => {
      const total = score - lengthPenalty(this.headword(line));
      if (total > 0 && total > (scores.get(line) ?? 0)) scores.set(line, total);
    };
    if (q.letters) {
      const anyLonger = canBePinyinPrefix(q);
      for (const at of occurrences(this.letters, anyLonger ? `\n${q.letters}` : `\n${q.letters}\n`)) {
        const line = lineAt(this.lettersAt, at + 1);
        const extra = this.lettersAt[line + 1]! - 1 - this.lettersAt[line]! - q.letters.length;
        add(line, extra ? pinyinPrefixScore(extra) : samePinyinScore(this.text(this.pinyinBytes, line), q));
      }
    }
    if (q.words) {
      const partial = canBeWordPrefix(q);
      for (const at of occurrences(this.words, partial ? ` ${q.words}` : ` ${q.words} `)) {
        const line = lineAt(this.wordsAt, at);
        const after = at + 1 + q.words.length;
        if (this.words.charCodeAt(after) !== SPACE) {
          add(line, WORD_PREFIX_SCORE);
          continue;
        }
        const exact =
          !!this.isEdge(at) &&
          !!this.isEdge(after) &&
          glossesOf(this.text(this.meaningBytes, line)).includes(q.words);
        add(line, wholeWordScore(exact, this.wordsAt[line + 1]! - 1 - this.wordsAt[line]!));
      }
    }
    return scores;
  }
}
