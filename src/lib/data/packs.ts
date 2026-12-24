/**
 * The files the browser downloads apart from the app itself. scripts/packs.ts makes them when the
 * site is built, from the already validated lessons, in the shape in which they are fastest to
 * download and to read: positions in lists instead of repeated ids and sentences, and nothing left
 * to check. What the pages use is made from them on demand (lib/data/content.ts).
 *
 * No imports but types: also used by the Node build scripts.
 */
import type { CuratedExercise } from "../types.ts";

/** An example sentence: its tokens joined with TOKEN_SEPARATOR, its pinyin and its translation. */
export type PackedSentence = [zh: string, pinyin: string, es: string];
export const TOKEN_SEPARATOR = "|";

/** A CC-CEDICT entry of a known headword. */
export type PackedDefinition = [pinyin: string, meaning: string];

/** What the pages of the words show: words.json. */
export interface WordsPack {
  /** The example sentences of every word ("" when it isn't valid: exercises refer to them by position). */
  examples: PackedSentence[];
  /** By position in VOCAB: the note (""), the positions of its examples and its entries in CC-CEDICT. */
  words: [note: string, examples: number[], definitions: PackedDefinition[]][];
  /** The first gloss in CC-CEDICT of every character with strokes. */
  chars: Record<string, string>;
}

/** The lessons' own exercises, by position in VOCAB: exercises.json. */
export type ExercisesPack = CuratedExercise[][];

/** A real phrase with a Spanish translation; its words by position in VOCAB. */
export type PackedPhrase = [
  zh: string,
  pinyin: string,
  es: string,
  words: number[],
  lesson: string,
  source: string,
];

/** A character's strokes: their outlines, their centre lines and which are the radical's. A line of strokes.txt each. */
export type PackedStrokes = [strokes: string[], medians: number[][][], radical?: number[]];

/** Separates the columns of dictionary.txt: headwords, pinyin and meanings, one entry per line in each. */
export const COLUMN_SEPARATOR = "\0";

/** Where each file is served: with a hash of its content in its name, so it never changes. */
export interface PackUrls {
  words: string;
  exercises: string;
  phrases: string;
  strokes: string;
  dictionary: string;
}
