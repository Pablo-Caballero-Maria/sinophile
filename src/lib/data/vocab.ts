/**
 * The vocabulary of every lesson folder (data/lección N/vocab.json) is part of the app's code:
 * scripts/prepare-data.ts checks it and leaves it ready when the site is built (every push to
 * GitHub rebuilds it), so lessons and words are there from the start.
 */
import bundle from "../../generated/vocab.json" with { type: "json" };
import { hanChars } from "../text.ts";
import type { Lesson, VocabEntry } from "../types.ts";

/** Lessons in order (by the number in the folder name). */
export const LESSONS: Lesson[] = (bundle as [number, string, string][]).map(([number, folder, lines]) => {
  const lesson = String(number);
  const words = lines.split("\n").map((line): VocabEntry => {
    const [id, hanzi, pinyin, es] = line.split("\t") as [string, string, string, string];
    return { id, hanzi, pinyin, es, lesson };
  });
  return { id: lesson, folder, number, words };
});
export const LESSON_BY_ID: ReadonlyMap<string, Lesson> = new Map(LESSONS.map((l) => [l.id, l]));

export const VOCAB: VocabEntry[] = LESSONS.flatMap((l) => l.words);
/** Where each word is in VOCAB (the data packs refer to the words by it). */
export const VOCAB_POSITION: ReadonlyMap<string, number> = new Map(VOCAB.map((w, i) => [w.id, i]));

export const wordById = (id: string): VocabEntry | undefined => VOCAB[VOCAB_POSITION.get(id) ?? -1];

const byHanzi = new Map<string, VocabEntry>();
for (const word of VOCAB) if (!byHanzi.has(word.hanzi)) byHanzi.set(word.hanzi, word);

/** The first vocabulary word written exactly `hanzi`. */
export const vocabByHanzi = (hanzi: string): VocabEntry | undefined => byHanzi.get(hanzi);

/** Words of the given lessons (all words when the list is empty). */
export const wordsOfLessons = (lessonIds: readonly string[]): VocabEntry[] =>
  lessonIds.length === 0 ? VOCAB : LESSONS.filter((l) => lessonIds.includes(l.id)).flatMap((l) => l.words);

/** The words with each character. */
const byChar = new Map<string, VocabEntry[]>();
for (const word of VOCAB)
  for (const char of new Set(hanChars(word.hanzi))) {
    const words = byChar.get(char);
    if (words) words.push(word);
    else byChar.set(char, [word]);
  }

/** The other words with some of its characters, in the order of the lessons. */
export function relatedWords(hanzi: string): VocabEntry[] {
  const chars = [...new Set(hanChars(hanzi))];
  const found = new Set(chars.flatMap((char) => byChar.get(char) ?? []));
  const related = [...found].filter((word) => word.hanzi !== hanzi);
  return chars.length < 2
    ? related
    : related.sort((a, b) => VOCAB_POSITION.get(a.id)! - VOCAB_POSITION.get(b.id)!);
}
