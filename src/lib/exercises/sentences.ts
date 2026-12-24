/**
 * Exercises of whole sentences: the real phrases of phrases.json (collected from open corpora by
 * scripts/build-phrases.ts) and the example sentences of the lessons (exercises.json). Each one
 * credits every word of its sentence, and the tiles exercises accept the other right answers a
 * lesson gives.
 */
import { shuffle } from "../random";
import { isPunctuation, normalizeLatin, normalizeZh, spanishWords, uniqueBy } from "../text";
import type { Sentence, Skill } from "../types";
import { sentenceKey, wordKey, type GenContext } from "./pool";
import type { Display, Exercise, Prompt, SentenceItem } from "./types";

let counter = 0;
const nextKey = (kind: string) => `${kind}-${++counter}`;

const base = (kind: string, skill: Skill, sentence: SentenceItem, instruction: string) => ({
  key: nextKey(kind),
  kind,
  skill,
  wordIds: sentence.words,
  items: [sentenceKey(sentence), ...sentence.words.map((id) => wordKey({ id }))],
  instruction,
});

const chinese = (s: Pick<SentenceItem, "zh">) => s.zh.join("");

/** A sentence as the components that show sentences take it. */
export const asSentence = (s: SentenceItem): Sentence => ({
  zh: s.zh,
  pinyin: s.pinyin,
  es: s.translation,
});

/** The faces of a sentence, as lib/exercises/kinds.ts names them. */
export type SentenceFace = "hanzi" | "pinyin" | "meaning" | "sound";

export function sentencePrompt(s: SentenceItem, face: SentenceFace): Prompt {
  switch (face) {
    case "hanzi":
      return { kind: "sentence", sentence: asSentence(s), showTranslation: false };
    case "pinyin":
      return { kind: "pinyin", text: s.pinyin };
    case "meaning":
      return { kind: "text", text: s.translation };
    case "sound":
      return { kind: "audio", speak: chinese(s), reveal: asSentence(s) };
  }
}

/* ───────────── wrong options ───────────── */

/** What sentences are compared by, worked out once each: every exercise goes through all of them. */
const comparable = new WeakMap<SentenceItem, { meaning: string; text: string; sound: string }>();
function comparableOf(s: SentenceItem) {
  let forms = comparable.get(s);
  if (!forms) {
    forms = {
      meaning: normalizeLatin(s.translation),
      text: normalizeZh(chinese(s)),
      sound: normalizeLatin(s.pinyin),
    };
    comparable.set(s, forms);
  }
  return forms;
}

/**
 * `count` other sentences to offer as wrong options: with another meaning, text and pinyin,
 * preferring those that share words with it (harder to tell apart).
 */
function wrongSentences(s: SentenceItem, ctx: GenContext, count: number): SentenceItem[] {
  const { meaning, text, sound } = comparableOf(s);
  const candidates = uniqueBy(
    shuffle(ctx.sentences, ctx.random).filter((p) => {
      const other = comparableOf(p);
      return other.meaning !== meaning && other.text !== text && other.sound !== sound;
    }),
    (p) => comparableOf(p).meaning,
  );
  const shared = (p: SentenceItem) => p.words.filter((id) => s.words.includes(id)).length;
  return uniqueBy(
    candidates.sort((a, b) => shared(b) - shared(a)),
    (p) => comparableOf(p).text,
  ).slice(0, count);
}

const OPTION_DISPLAY: Record<"hanzi" | "pinyin" | "meaning", (s: SentenceItem) => Display> = {
  hanzi: (s) => ({ kind: "hanzi", text: chinese(s), pinyin: s.pinyin }),
  pinyin: (s) => ({ kind: "pinyin", text: s.pinyin }),
  meaning: (s) => ({ kind: "text", text: s.translation }),
};

const CHOICE_INSTRUCTIONS: Record<SentenceFace, Partial<Record<"hanzi" | "pinyin" | "meaning", string>>> = {
  hanzi: { meaning: "¿Qué significa?", pinyin: "¿Cómo se lee?" },
  meaning: { hanzi: "¿Cómo se dice en chino?" },
  pinyin: { hanzi: "¿Qué frase es?", meaning: "¿Qué significa?" },
  sound: { hanzi: "Escucha y elige la frase", meaning: "Escucha y elige qué significa" },
};

/** Shown one face of a sentence, which of four sentences' `to` face is right (null with too few sentences). */
export function chooseSentence(
  kind: string,
  skill: Skill,
  s: SentenceItem,
  from: SentenceFace,
  to: "hanzi" | "pinyin" | "meaning",
  ctx: GenContext,
): Exercise | null {
  const wrong = wrongSentences(s, ctx, 3);
  if (wrong.length < 3) return null;
  return {
    ...base(kind, skill, s, CHOICE_INSTRUCTIONS[from][to]!),
    type: "choice",
    prompt: sentencePrompt(s, from),
    options: shuffle(
      [s, ...wrong].map((p, i) => ({ id: i === 0 ? "ok" : `w${i}`, display: OPTION_DISPLAY[to](p) })),
      ctx.random,
    ),
    answerId: "ok",
  };
}

/* ───────────── tiles ───────────── */

/** Chinese tiles: the sentence's words and two that don't belong (the lesson's own, if it has them). */
function chineseTiles(s: SentenceItem, ctx: GenContext) {
  const tokens = s.zh.filter((t) => !isPunctuation(t));
  const given = s.distractors?.zh ?? [];
  const extra = given.length
    ? given
    : shuffle(
        ctx.vocab.filter((w) => !tokens.includes(w.hanzi) && !chinese(s).includes(w.hanzi)),
        ctx.random,
      )
        .sort((a, b) => Number(b.lesson === s.lesson) - Number(a.lesson === s.lesson))
        .slice(0, 2)
        .map((w) => w.hanzi);
  return shuffle([...tokens, ...extra], ctx.random);
}

const BUILD_INSTRUCTIONS: Record<"meaning" | "pinyin" | "sound", string> = {
  meaning: "Traduce al chino",
  pinyin: "Escribe la frase en hanzi",
  sound: "Escucha y ordena la frase",
};

/** Build the Chinese sentence with tiles, from its translation, its pinyin or its sound. */
export function buildChinese(
  kind: string,
  skill: Skill,
  s: SentenceItem,
  from: "meaning" | "pinyin" | "sound",
  ctx: GenContext,
): Exercise {
  return {
    ...base(kind, skill, s, BUILD_INSTRUCTIONS[from]),
    type: "tiles",
    prompt: sentencePrompt(s, from),
    lang: "zh",
    tiles: chineseTiles(s, ctx),
    // e.g. time words may go before or after the subject: 星期一我有考试 / 我星期一有考试
    answers: [chinese(s), ...(s.accept?.zh ?? [])].map(normalizeZh),
    solution: chinese(s),
  };
}

/** `count` different words of other translations, none of them among `words` (normalised). */
function otherWords(words: ReadonlySet<string>, ctx: GenContext, count: number): string[] {
  const seen = new Set(words);
  const found: string[] = [];
  for (const word of shuffle(
    ctx.sentences.flatMap((p) => spanishWords(p.translation)),
    ctx.random,
  )) {
    if (found.length === count) break;
    const form = normalizeLatin(word);
    if (seen.has(form)) continue;
    seen.add(form);
    found.push(word);
  }
  return found;
}

/** Build the translation with tiles of its words (and three from other translations). */
export function buildTranslation(kind: string, s: SentenceItem, ctx: GenContext): Exercise | null {
  const words = spanishWords(s.translation);
  if (words.length === 0) return null;
  const inSentence = new Set(words.map(normalizeLatin));
  const given = s.distractors?.es ?? [];
  const extra = given.length ? given : otherWords(inSentence, ctx, 3);
  return {
    ...base(kind, "sentences", s, "Traduce al español"),
    type: "tiles",
    prompt: sentencePrompt(s, "hanzi"),
    lang: "es",
    tiles: shuffle([...words, ...extra], ctx.random),
    answers: [s.translation, ...(s.accept?.es ?? [])].map(normalizeLatin),
    solution: s.translation,
  };
}

/* ───────────── speaking and cards ───────────── */

const SPEAK_INSTRUCTIONS: Record<"hanzi" | "pinyin" | "sound", string> = {
  hanzi: "Lee la frase en voz alta",
  pinyin: "Lee el pinyin en voz alta",
  sound: "Escucha y repite la frase",
};

/** Say the sentence aloud, shown its hanzi or its pinyin, or after hearing it. */
export const speakSentence = (
  kind: string,
  s: SentenceItem,
  from: "hanzi" | "pinyin" | "sound",
): Exercise => ({
  ...base(kind, "speaking", s, SPEAK_INSTRUCTIONS[from]),
  type: "speak",
  prompt: sentencePrompt(s, from),
  hanzi: chinese(s),
  pinyin: s.pinyin,
  translation: s.translation,
});

/** A flashcard of a sentence: the translation, and on its back the hanzi and the pinyin. */
export const sentenceCard = (kind: string, s: SentenceItem): Exercise => ({
  ...base(kind, "sentences", s, "¿Cómo se dice en chino?"),
  type: "flashcard",
  meaning: s.translation,
  hanzi: chinese(s),
  pinyin: s.pinyin,
  source: s.source,
});
