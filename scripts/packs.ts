/**
 * Makes the files of src/lib/data/packs.ts from the validated lessons, CC-CEDICT and the stroke
 * data. Pure: scripts/prepare-data.ts writes them.
 */
import {
  TOKEN_SEPARATOR,
  type ExercisesPack,
  type PackedGloss,
  type PackedPhrase,
  type PackedStrokes,
  type WordsPack,
} from "../src/lib/data/packs.ts";
import type { HskWord } from "../src/lib/hsk.ts";
import { canonicalPinyin } from "../src/lib/pinyin.ts";
import { hanChars } from "../src/lib/text.ts";
import type { ExercisesFile, Phrase, VocabEntry } from "../src/lib/types.ts";

/** An entry of data/cedict.json. */
export type CedictEntry = [hanzi: string, pinyin: string, meaning: string];

/** Sentences are kept as text with separators: no token may contain one. */
const joinTokens = (tokens: readonly string[]) =>
  tokens.map((token) => token.replaceAll(TOKEN_SEPARATOR, "｜")).join(TOKEN_SEPARATOR);

/** Every character of the words and of their examples: those whose strokes the app brings. */
export function charactersOf(vocab: readonly VocabEntry[], sets: ExercisesFile["words"]): string[] {
  const texts = [
    ...vocab.map((w) => w.hanzi),
    ...Object.values(sets).flatMap((set) => set.examples.map((s) => s.zh.join(""))),
  ];
  return [...new Set(texts.flatMap(hanChars))];
}

/**
 * CC-CEDICT's pinyin and meaning of the words of the HSK list, of their characters and of `chars`: all
 * that can be opened without being in the course. Of a headword with several readings (听 tīng, but
 * also an archaic yǐn that comes first), the one of the course or else of the HSK list.
 */
export function glossesFor(
  chars: readonly string[],
  vocab: readonly VocabEntry[],
  hsk: readonly HskWord[],
  cedict: readonly CedictEntry[],
): WordsPack["glosses"] {
  const wanted = new Set([...chars, ...hsk.flatMap(({ hanzi }) => [hanzi, ...hanChars(hanzi)])]);
  const readings = new Map<string, PackedGloss[]>();
  for (const [hanzi, pinyin, meaning] of cedict) {
    if (!wanted.has(hanzi)) continue;
    const others = readings.get(hanzi);
    if (others) others.push([pinyin, meaning]);
    else readings.set(hanzi, [[pinyin, meaning]]);
  }
  const taught = new Map([...hsk, ...vocab].map(({ hanzi, pinyin }) => [hanzi, pinyin]));
  const glossOf = (hanzi: string): PackedGloss | undefined => {
    const pinyin = taught.get(hanzi);
    const found = readings.get(hanzi);
    if (!pinyin) return found?.[0];
    if (!found) return [pinyin, ""];
    const { letters, tones } = canonicalPinyin(pinyin);
    const alike = found.filter(([p]) => canonicalPinyin(p).letters === letters);
    return alike.find(([p]) => canonicalPinyin(p).tones.join() === tones.join()) ?? alike[0] ?? found[0];
  };
  return Object.fromEntries(
    [...wanted].flatMap((hanzi) => {
      const gloss = glossOf(hanzi);
      return gloss ? [[hanzi, gloss] as const] : [];
    }),
  );
}

export function packWords(
  vocab: readonly VocabEntry[],
  sets: ExercisesFile["words"],
  glosses: WordsPack["glosses"],
): WordsPack {
  const examples: WordsPack["examples"] = [];
  const words = vocab.map(({ id }): WordsPack["words"][number] => {
    const set = sets[id];
    const own = (set?.examples ?? []).map((s) => examples.push([joinTokens(s.zh), s.pinyin, s.es]) - 1);
    return [set?.note ?? "", own];
  });
  return { examples, words, glosses };
}

export const packExercises = (vocab: readonly VocabEntry[], sets: ExercisesFile["words"]): ExercisesPack =>
  vocab.map(({ id }) => sets[id]?.exercises ?? []);

/** The real phrases that are practised: those with a Spanish translation. */
export function packPhrases(vocab: readonly VocabEntry[], phrases: readonly Phrase[]): PackedPhrase[] {
  const positions = new Map(vocab.map((w, i) => [w.id, i]));
  return phrases
    .filter((p) => p.lang === "es")
    .map((p) => [
      joinTokens(p.zh),
      p.pinyin,
      p.translation,
      p.words.map((id) => positions.get(id)!),
      p.lesson,
      p.source,
    ]);
}

/** A character's file in hanzi-writer-data. */
export interface StrokeFile {
  strokes: string[];
  medians: number[][][];
  /** The strokes of its radical. */
  radStrokes?: number[];
}

/** A first line with the characters, and a line with the strokes of each. */
export function packStrokes(strokes: ReadonlyMap<string, StrokeFile>): string {
  const line = ({ strokes, medians, radStrokes }: StrokeFile): PackedStrokes => {
    // "M 12 34 L 5 6 Z" → "M12 34L5 6Z": the same path, shorter.
    const outlines = strokes.map((d) => d.replace(/\s*([A-Z])\s*/g, "$1").trim());
    return radStrokes?.length ? [outlines, medians, radStrokes] : [outlines, medians];
  };
  return [[...strokes.keys()].join(""), ...[...strokes.values()].map((s) => JSON.stringify(line(s)))].join(
    "\n",
  );
}
