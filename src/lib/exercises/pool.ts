/**
 * What a practice session draws its exercises from (its pool) and the context every exercise is
 * built in. The pool holds the words of the chosen lessons, their sentences (the real phrases of
 * phrases.json and the example sentences of exercises.json) and the lessons' own exercises (fill in the blank, dialogues, questions).
 */
import { pick, type Random } from "../random.ts";
import { normalizeZh, uniqueBy } from "../text.ts";
import type { CuratedExercise, Phrase, VocabEntry, WordSet } from "../types.ts";
import type { SentenceItem } from "./types.ts";

/** The lessons' exercises that aren't translations (those come with their sentences). */
export type ClassExercise = Exclude<CuratedExercise, { type: "translate" }>;

/** One of the lessons' own exercises, with the word it was written for. */
export interface Curated<T extends ClassExercise["type"] = ClassExercise["type"]> {
  word: VocabEntry;
  set: WordSet;
  exercise: Extract<ClassExercise, { type: T }>;
}

export interface Pool {
  words: VocabEntry[];
  sentences: SentenceItem[];
  /** The lessons' own exercises of the pool's words, by type. */
  curated: { [T in ClassExercise["type"]]: Curated<T>[] };
}

export interface GenContext {
  /** The whole vocabulary: where wrong options and extra tiles come from. */
  vocab: VocabEntry[];
  /** Every sentence (any lesson): wrong options of the sentence exercises. */
  sentences: SentenceItem[];
  /** Show pinyin under the hanzi of a prompt (when the pinyin isn't what is asked). */
  showPinyin: boolean;
  random: Random;
  /** What the previous exercise practised (its `items`): not drawn again right away if there's anything else. */
  recent: ReadonlySet<string>;
}

/** The sentences' keys, worked out once each: every draw goes through all of them. */
const sentenceKeys = new WeakMap<readonly string[], string>();

/** What a pool's items are told apart by: a word's id, a sentence's text. */
export const wordKey = (word: Pick<VocabEntry, "id">): string => `w:${word.id}`;
export function sentenceKey({ zh }: Pick<SentenceItem, "zh">): string {
  let key = sentenceKeys.get(zh);
  if (key === undefined) {
    key = `s:${normalizeZh(zh.join(""))}`;
    sentenceKeys.set(zh, key);
  }
  return key;
}

/** One of `items` at random, every one equally likely, avoiding the previous exercise's when there are others. */
export function drawItem<T>(items: readonly T[], key: (item: T) => string, ctx: GenContext): T | null {
  if (items.length === 0) return null;
  // Drawing again until it isn't a recent one is as uniform as choosing among the others, without
  // going through the whole list. Only a list with hardly anything else is worth filtering.
  for (let tries = 0; tries < 8; tries++) {
    const item = pick(items, ctx.random);
    if (!ctx.recent.has(key(item))) return item;
  }
  const fresh = items.filter((item) => !ctx.recent.has(key(item)));
  return pick(fresh.length ? fresh : items, ctx.random);
}

/**
 * The example sentences of the lessons (exercises.json) as sentences to practise: each credits its
 * own word and any other word of the vocabulary in it, and brings along the other right answers and
 * wrong tiles of the translation exercises written for it.
 */
export function classSentences(sets: Record<string, WordSet>, vocab: readonly VocabEntry[]): SentenceItem[] {
  const byId = new Map(vocab.map((w) => [w.id, w]));
  const byHanzi = new Map(vocab.map((w) => [w.hanzi, w]));
  return Object.entries(sets).flatMap(([wordId, set]) => {
    const word = byId.get(wordId);
    if (!word) return [];
    return set.examples.flatMap((sentence, index) => {
      if (sentence.zh.length === 0) return [];
      const translations = set.exercises.filter(
        (e): e is Extract<CuratedExercise, { type: "translate" }> =>
          e.type === "translate" && e.example === index,
      );
      const of = (direction: "zh-es" | "es-zh", field: "accept" | "distractors") =>
        translations.filter((t) => t.direction === direction).flatMap((t) => t[field] ?? []);
      const others = sentence.zh.flatMap((token) => byHanzi.get(token)?.id ?? []);
      return [
        {
          zh: sentence.zh,
          pinyin: sentence.pinyin,
          translation: sentence.es,
          words: [...new Set([wordId, ...others])],
          lesson: word.lesson,
          source: "clase",
          accept: { es: of("zh-es", "accept"), zh: of("es-zh", "accept") },
          distractors: { es: of("zh-es", "distractors"), zh: of("es-zh", "distractors") },
        } satisfies SentenceItem,
      ];
    });
  });
}

/**
 * The sentences to practise: the lessons' examples first (they have more answers), then the real
 * phrases that have a Spanish translation (those only in English aren't practised).
 */
export const allSentences = (
  sets: Record<string, WordSet>,
  phrases: readonly Phrase[],
  vocab: readonly VocabEntry[],
): SentenceItem[] =>
  uniqueBy<SentenceItem>(
    [...classSentences(sets, vocab), ...phrases.filter((p) => p.lang === "es")],
    sentenceKey,
  );

/** The pool of a session: `words`, the sentences of `lessons` (all when none) and the lessons' exercises of those words. */
export function buildPool(
  words: readonly VocabEntry[],
  sentences: readonly SentenceItem[],
  sets: Record<string, WordSet>,
  lessons: readonly string[],
): Pool {
  const curated: Pool["curated"] = { fill: [], dialogue: [], choice: [] };
  for (const word of words) {
    const set = sets[word.id];
    if (!set) continue;
    for (const exercise of set.exercises)
      if (exercise.type !== "translate") (curated[exercise.type] as Curated[]).push({ word, set, exercise });
  }
  const chosen = new Set(lessons);
  return {
    words: [...words],
    sentences: chosen.size ? sentences.filter((s) => chosen.has(s.lesson)) : [...sentences],
    curated,
  };
}

const pools = new WeakMap<Record<string, WordSet>, Map<string, Pool>>();

/** The same, made only once for each choice of lessons. */
export function poolOf(
  words: readonly VocabEntry[],
  { sets, sentences }: { sets: Record<string, WordSet>; sentences: readonly SentenceItem[] },
  lessons: readonly string[],
): Pool {
  let made = pools.get(sets);
  if (!made) pools.set(sets, (made = new Map()));
  const key = lessons.join();
  let pool = made.get(key);
  if (!pool) made.set(key, (pool = buildPool(words, sentences, sets, lessons)));
  return pool;
}
