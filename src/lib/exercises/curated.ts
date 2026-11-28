/**
 * The lessons' own exercises (exercises.json, written per word by Claude following
 * data/instructions.txt): filling the blank of an example sentence, choosing the right reply of a
 * dialogue and answering a question. Their translations become tiles exercises of their sentences
 * (pool.ts, sentences.ts).
 */
import { shuffle } from "../random";
import { uniqueBy } from "../text";
import type { VocabEntry, WordSet } from "../types";
import { wordKey, type ClassExercise, type GenContext } from "./pool";
import type { Display, Exercise } from "./types";
import { distractorWords, textDisplay } from "./words";

let counter = 0;
const nextKey = (kind: string) => `${kind}-${++counter}`;

const base = (kind: string, word: VocabEntry, instruction: string) => ({
  key: nextKey(kind),
  kind,
  skill: "sentences" as const,
  wordIds: [word.id],
  items: [wordKey(word)],
  instruction,
});

/** Completa la frase: the example sentence with a blank, its translation, and four words for it. */
export function fillBlank(
  kind: string,
  word: VocabEntry,
  set: WordSet,
  ex: Extract<ClassExercise, { type: "fill" }>,
  ctx: GenContext,
): Exercise | null {
  const sentence = set.examples[ex.example];
  const blankToken = ex.blank ?? word.hanzi;
  const blank = sentence?.zh.indexOf(blankToken) ?? -1;
  if (!sentence || blank < 0) return null;
  const wrong = ex.distractors?.length
    ? ex.distractors
    : distractorWords(word, ctx, 3, (w) => w.hanzi === blankToken).map((w) => w.hanzi);
  const options = shuffle(
    uniqueBy([blankToken, ...wrong.filter((d) => d !== blankToken)].slice(0, 4), (t) => t),
    ctx.random,
  );
  return {
    ...base(kind, word, "Completa la frase"),
    type: "choice",
    prompt: { kind: "sentence", sentence, blank, showTranslation: true },
    options: options.map((t) => ({ id: t, display: { kind: "hanzi", text: t } })),
    answerId: blankToken,
  };
}

/** Elige la respuesta adecuada: a line of a dialogue, and the reply that fits it among others. */
export function dialogue(
  kind: string,
  word: VocabEntry,
  ex: Extract<ClassExercise, { type: "dialogue" }>,
  ctx: GenContext,
): Exercise {
  const options = shuffle(
    [ex.answer, ...ex.wrong].map((s, i) => ({
      id: i === 0 ? "answer" : `w${i}`,
      display: { kind: "hanzi", text: s.zh.join(""), pinyin: s.pinyin } as Display,
    })),
    ctx.random,
  );
  return {
    ...base(kind, word, "Elige la respuesta adecuada"),
    type: "choice",
    prompt: { kind: "sentence", sentence: ex.prompt, showTranslation: false },
    options,
    answerId: "answer",
    explanation: `«${ex.prompt.es}» → «${ex.answer.es}»`,
  };
}

/** A question in Spanish about the word (its classifier, its tones…), with its options. */
export const question = (
  kind: string,
  word: VocabEntry,
  ex: Extract<ClassExercise, { type: "choice" }>,
  ctx: GenContext,
): Exercise => ({
  ...base(kind, word, "Elige la respuesta correcta"),
  type: "choice",
  prompt: { kind: "text", text: ex.question },
  options: shuffle(
    ex.options.map((o) => ({ id: o, display: textDisplay(o) })),
    ctx.random,
  ),
  answerId: ex.answer,
  explanation: ex.explanation,
});
