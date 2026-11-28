/**
 * Exercises made of real phrases (phrases.json, collected by scripts/build-phrases.ts): the phrase
 * flashcards and the graded drills the infinite mode mixes in with those of words (what a phrase
 * means, how to say a translation, which phrase was heard, and a dictation with tiles). Each one
 * credits every word of its phrase. Wrong options always share the language of the right one (a phrase whose sources
 * only translate it into English is asked among English translations).
 */
import { wordMastery } from "../progress/model";
import { isPunctuation, normalizeLatin, normalizeZh, pick, shuffle, uniqueBy } from "../text";
import type { Phrase, Sentence, Skill } from "../types";
import type { GenContext } from "./generate";
import type { CardFront, Display, Exercise, SessionParams } from "./types";

let counter = 0;
const nextKey = (type: string) => `phrase-${type}-${++counter}`;

const base = (type: string, skill: Skill, phrase: Phrase, instruction: string) => ({
  key: nextKey(type),
  skill,
  wordIds: phrase.words,
  instruction,
});

const chinese = (p: Phrase) => p.zh.join("");

/** A phrase as an example sentence, for the components that show sentences. */
export const phraseSentence = (p: Phrase): Sentence => ({
  zh: p.zh,
  pinyin: p.pinyin,
  es: p.translation,
  ...(p.lang === "en" ? { translationLang: "en" as const } : {}),
});

/** The phrases a session works with: those of its lessons, or those with one of its words. */
export function phrasesInScope(
  params: Pick<SessionParams, "lessons" | "words">,
  phrases: readonly Phrase[],
): Phrase[] {
  if (params.words.length) return phrases.filter((p) => p.words.some((id) => params.words.includes(id)));
  if (params.lessons.length) return phrases.filter((p) => params.lessons.includes(p.lesson));
  return [...phrases];
}

/** How well the learner knows the words of a phrase (0-1). */
const mastery = (p: Phrase, ctx: GenContext) =>
  p.words.reduce((sum, id) => sum + wordMastery(ctx.progress, id), 0) / p.words.length;

/* ───────────── flashcards ───────────── */

/** What each face asks about a phrase, and the skill it trains. */
const CARD_PROMPTS: Record<CardFront, { instruction: string; skill: Skill }> = {
  es: { instruction: "¿Cómo se dice en chino?", skill: "sentences" },
  hanzi: { instruction: "¿Cómo se lee y qué significa?", skill: "sentences" },
  pinyin: { instruction: "¿Qué frase es?", skill: "pinyin" },
  audio: { instruction: "¿Qué frase has oído?", skill: "listening" },
};

export const phraseCard = (phrase: Phrase, front: CardFront): Exercise => ({
  ...base("card", CARD_PROMPTS[front].skill, phrase, CARD_PROMPTS[front].instruction),
  type: "phrasecard",
  phrase,
  front,
});

/** Up to `count` phrase cards, the phrases with the weakest words first, each on one of `fronts`. */
export function phraseCards(phrases: readonly Phrase[], ctx: GenContext, count: number, fronts: CardFront[]) {
  const weakest = shuffle(phrases, ctx.random).sort((a, b) => mastery(a, ctx) - mastery(b, ctx));
  return weakest.slice(0, count).map((p) => phraseCard(p, pick(fronts, ctx.random)));
}

/* ───────────── graded drills (infinite mode) ───────────── */

/**
 * `count` other phrases to offer as wrong options: in the same language, with another meaning and
 * another text, preferring those that share words with it (harder to tell apart).
 */
function wrongPhrases(phrase: Phrase, ctx: GenContext, count: number): Phrase[] {
  const meaning = normalizeLatin(phrase.translation);
  const text = normalizeZh(chinese(phrase));
  const candidates = uniqueBy(
    shuffle(ctx.phrases, ctx.random).filter(
      (p) =>
        p.lang === phrase.lang &&
        normalizeLatin(p.translation) !== meaning &&
        normalizeZh(chinese(p)) !== text,
    ),
    (p) => normalizeLatin(p.translation),
  );
  const shared = (p: Phrase) => p.words.filter((id) => phrase.words.includes(id)).length;
  return uniqueBy(
    candidates.sort((a, b) => shared(b) - shared(a)),
    (p) => normalizeZh(chinese(p)),
  ).slice(0, count);
}

const chineseOption = (p: Phrase, i: number) => ({
  id: i === 0 ? "ok" : `w${i}`,
  display: { kind: "hanzi", text: chinese(p), pinyin: p.pinyin } as Display,
});

/** "(en inglés)" when the translations offered are English ones. */
const inEnglish = (p: Phrase) => (p.lang === "en" ? " (en inglés)" : "");

/** Shows a phrase: which of four translations is right. */
export function phraseMeaning(phrase: Phrase, ctx: GenContext): Exercise | null {
  const wrong = wrongPhrases(phrase, ctx, 3);
  if (wrong.length < 3) return null;
  return {
    ...base("meaning", "sentences", phrase, `¿Qué significa?${inEnglish(phrase)}`),
    type: "choice",
    prompt: { kind: "sentence", sentence: phraseSentence(phrase), showTranslation: false },
    options: shuffle(
      [phrase, ...wrong].map((p, i) => ({
        id: i === 0 ? "ok" : `w${i}`,
        display: { kind: "text", text: p.translation } as Display,
      })),
      ctx.random,
    ),
    answerId: "ok",
  };
}

/** Shows a translation: which of four phrases says it. */
export function phraseReverse(phrase: Phrase, ctx: GenContext): Exercise | null {
  const wrong = wrongPhrases(phrase, ctx, 3);
  if (wrong.length < 3) return null;
  return {
    ...base("reverse", "sentences", phrase, `¿Cómo se dice en chino?${inEnglish(phrase)}`),
    type: "choice",
    prompt: { kind: "text", text: phrase.translation },
    options: shuffle([phrase, ...wrong].map(chineseOption), ctx.random),
    answerId: "ok",
  };
}

/** Plays a phrase: which of four phrases it was. */
export function phraseListen(phrase: Phrase, ctx: GenContext): Exercise | null {
  const wrong = wrongPhrases(phrase, ctx, 3);
  if (wrong.length < 3) return null;
  return {
    ...base("listen", "listening", phrase, "Escucha y elige la frase"),
    type: "choice",
    prompt: { kind: "audio", speak: chinese(phrase), reveal: phraseSentence(phrase) },
    options: shuffle([phrase, ...wrong].map(chineseOption), ctx.random),
    answerId: "ok",
  };
}

/** Plays a phrase: build it with its words (and two that don't belong). */
export function phraseDictation(phrase: Phrase, ctx: GenContext): Exercise {
  const tokens = phrase.zh.filter((t) => !isPunctuation(t));
  const extra = shuffle(
    ctx.vocab.filter((w) => !tokens.includes(w.hanzi) && !chinese(phrase).includes(w.hanzi)),
    ctx.random,
  )
    .sort((a, b) => Number(b.lesson === phrase.lesson) - Number(a.lesson === phrase.lesson))
    .slice(0, 2)
    .map((w) => w.hanzi);
  return {
    ...base("dictation", "listening", phrase, "Escucha y ordena la frase"),
    type: "tiles",
    prompt: { kind: "audio", speak: chinese(phrase), reveal: phraseSentence(phrase) },
    lang: "zh",
    tiles: shuffle([...tokens, ...extra], ctx.random),
    answers: [normalizeZh(chinese(phrase))],
    solution: chinese(phrase),
  };
}

type Drill = (phrase: Phrase, ctx: GenContext) => Exercise | null;

/**
 * A graded exercise of one of `phrases` (those with weak words more often), or null when none can
 * be built (too few phrases for four options in silent mode, where there is no dictation).
 */
export function phraseDrill(phrases: readonly Phrase[], ctx: GenContext): Exercise | null {
  if (phrases.length === 0) return null;
  const weights = phrases.map((p) => 1.2 - mastery(p, ctx));
  let roll = ctx.random() * weights.reduce((a, b) => a + b, 0);
  const phrase = phrases.find((_, i) => (roll -= weights[i]!) <= 0) ?? phrases.at(-1)!;
  const drills: Drill[] = ctx.silent
    ? [phraseMeaning, phraseReverse]
    : [phraseMeaning, phraseReverse, phraseListen, phraseDictation];
  for (const drill of shuffle(drills, ctx.random)) {
    const exercise = drill(phrase, ctx);
    if (exercise) return exercise;
  }
  return null;
}
