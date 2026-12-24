/**
 * Makes the files of src/lib/data/packs.ts from the validated lessons, CC-CEDICT and the stroke
 * data. Pure: scripts/prepare-data.ts writes them.
 */
import {
  COLUMN_SEPARATOR,
  TOKEN_SEPARATOR,
  type ExercisesPack,
  type PackedDefinition,
  type PackedPhrase,
  type PackedStrokes,
  type WordsPack,
} from "../src/lib/data/packs.ts";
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

export function packWords(
  vocab: readonly VocabEntry[],
  sets: ExercisesFile["words"],
  cedict: readonly CedictEntry[],
  chars: readonly string[],
): WordsPack {
  const headwords = new Map<string, PackedDefinition[]>();
  for (const [hanzi, pinyin, meaning] of cedict) {
    const definitions = headwords.get(hanzi);
    if (definitions) definitions.push([pinyin, meaning]);
    else headwords.set(hanzi, [[pinyin, meaning]]);
  }
  const examples: WordsPack["examples"] = [];
  const words = vocab.map(({ id, hanzi }): WordsPack["words"][number] => {
    const set = sets[id];
    const own = (set?.examples ?? []).map((s) => examples.push([joinTokens(s.zh), s.pinyin, s.es]) - 1);
    return [set?.note ?? "", own, headwords.get(hanzi) ?? []];
  });
  const glosses = chars.flatMap((char) => {
    const first = headwords.get(char)?.[0];
    return first ? [[char, first[1]] as const] : [];
  });
  return { examples, words, chars: Object.fromEntries(glosses) };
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

/** CC-CEDICT by columns: alike texts together are smaller, and each is searched on its own (lib/dictionary.ts). */
export const packDictionary = (cedict: readonly CedictEntry[]): string =>
  [0, 1, 2].map((i) => cedict.map((e) => e[i]!.replace(/[\n\0]/g, " ")).join("\n")).join(COLUMN_SEPARATOR);
