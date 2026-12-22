/**
 * What a practice session draws its exercises from (its pool) and the context every exercise is
 * built in. The pool holds the words of the chosen lessons (or the chosen words), the sentences
 * with them (the real phrases of phrases.json and the example sentences of exercises.json) and the
 * lessons' own exercises (fill in the blank, dialogues, questions).
 */
import { pick, type Random } from "../random";
import { normalizeZh, uniqueBy } from "../text";
import type { CuratedExercise, Phrase, VocabEntry, WordSet } from "../types";
import type { SentenceItem } from "./types";

/** The lessons' exercises that aren't translations (those come with their sentences). */
export type ClassExercise = Exclude<CuratedExercise, { type: "translate" }>;

export interface Pool {
  words: VocabEntry[];
  sentences: SentenceItem[];
  /** The lessons' own exercises of the pool's words. */
  curated: { word: VocabEntry; set: WordSet; exercise: ClassExercise }[];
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

/** What a pool's items are told apart by: a word's id, a sentence's text. */
export const wordKey = (word: Pick<VocabEntry, "id">): string => `w:${word.id}`;
export const sentenceKey = (sentence: Pick<SentenceItem, "zh">): string =>
  `s:${normalizeZh(sentence.zh.join(""))}`;

/** One of `items` at random, every one equally likely, avoiding the previous exercise's when there are others. */
export function drawItem<T>(items: readonly T[], key: (item: T) => string, ctx: GenContext): T | null {
  if (items.length === 0) return null;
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

/**
 * The pool of a session: `words` and the sentences that practise them (a sentence of the chosen
 * lessons, or with one of the chosen words), and the lessons' exercises of those words.
 */
export function buildPool(
  words: readonly VocabEntry[],
  sentences: readonly SentenceItem[],
  sets: Record<string, WordSet>,
  scope: { lessons: readonly string[]; words: readonly string[] },
): Pool {
  const ids = new Set(words.map((w) => w.id));
  const inScope = (s: SentenceItem) =>
    scope.words.length
      ? s.words.some((id) => ids.has(id))
      : scope.lessons.length === 0 || scope.lessons.includes(s.lesson);
  return {
    words: [...words],
    sentences: sentences.filter(inScope),
    curated: words.flatMap((word) => {
      const set = sets[word.id];
      if (!set) return [];
      return set.exercises
        .filter((e): e is ClassExercise => e.type !== "translate")
        .map((exercise) => ({ word, set, exercise }));
    }),
  };
}
