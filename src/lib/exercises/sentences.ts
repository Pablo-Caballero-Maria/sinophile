/**
 * Exercises of whole sentences: the real phrases of phrases.json (collected from open corpora by
 * scripts/build-phrases.ts) and the example sentences of the lessons (exercises.json). Each one
 * credits every word of its sentence. Wrong options share the language of the right one (a phrase
 * whose sources only translate it into English is asked among English translations), and the
 * tiles exercises accept the other right answers a lesson gives.
 */
import { shuffle } from "../random";
import { isPunctuation, normalizeLatin, normalizeZh, spanishWords, uniqueBy } from "../text";
import type { Sentence, Skill } from "../types";
import { sentenceKey, wordKey, type GenContext } from "./pool";
import type { CardFront, Display, Exercise, Prompt, SentenceItem } from "./types";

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
  ...(s.lang === "en" ? { translationLang: "en" as const } : {}),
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

/**
 * When the translation involved is an English one: "(del inglés)" if it is what's shown, "(en
 * inglés)" if it is what's asked for.
 */
const english = (s: SentenceItem, shown: boolean) =>
  s.lang !== "en" ? "" : shown ? " (del inglés)" : " (en inglés)";

/* ───────────── wrong options ───────────── */

/**
 * `count` other sentences to offer as wrong options: in the same language, with another meaning,
 * text and pinyin, preferring those that share words with it (harder to tell apart).
 */
function wrongSentences(s: SentenceItem, ctx: GenContext, count: number): SentenceItem[] {
  const meaning = normalizeLatin(s.translation);
  const text = normalizeZh(chinese(s));
  const sound = normalizeLatin(s.pinyin);
  const candidates = uniqueBy(
    shuffle(ctx.sentences, ctx.random).filter(
      (p) =>
        p.lang === s.lang &&
        normalizeLatin(p.translation) !== meaning &&
        normalizeZh(chinese(p)) !== text &&
        normalizeLatin(p.pinyin) !== sound,
    ),
    (p) => normalizeLatin(p.translation),
  );
  const shared = (p: SentenceItem) => p.words.filter((id) => s.words.includes(id)).length;
  return uniqueBy(
    candidates.sort((a, b) => shared(b) - shared(a)),
    (p) => normalizeZh(chinese(p)),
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
  const note = from === "meaning" ? english(s, true) : to === "meaning" ? english(s, false) : "";
  return {
    ...base(kind, skill, s, `${CHOICE_INSTRUCTIONS[from][to]}${note}`),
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
    ...base(kind, skill, s, `${BUILD_INSTRUCTIONS[from]}${from === "meaning" ? english(s, true) : ""}`),
    type: "tiles",
    prompt: sentencePrompt(s, from),
    lang: "zh",
    tiles: chineseTiles(s, ctx),
    // e.g. time words may go before or after the subject: 星期一我有考试 / 我星期一有考试
    answers: [chinese(s), ...(s.accept?.zh ?? [])].map(normalizeZh),
    solution: chinese(s),
  };
}

/** Build the translation with tiles of its words (and three from other translations in that language). */
export function buildTranslation(kind: string, s: SentenceItem, ctx: GenContext): Exercise | null {
  const words = spanishWords(s.translation);
  if (words.length === 0) return null;
  const inSentence = new Set(words.map(normalizeLatin));
  const given = s.distractors?.es ?? [];
  const extra = given.length
    ? given
    : uniqueBy(
        shuffle(
          ctx.sentences.filter((p) => p.lang === s.lang).flatMap((p) => spanishWords(p.translation)),
          ctx.random,
        ).filter((w) => !inSentence.has(normalizeLatin(w))),
        normalizeLatin,
      ).slice(0, 3);
  return {
    ...base(kind, "sentences", s, s.lang === "en" ? "Traduce al inglés" : "Traduce al español"),
    type: "tiles",
    prompt: sentencePrompt(s, "hanzi"),
    lang: s.lang,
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

const CARD_PROMPTS: Record<CardFront, { instruction: string; skill: Skill }> = {
  es: { instruction: "¿Cómo se dice en chino?", skill: "sentences" },
  hanzi: { instruction: "¿Cómo se lee y qué significa?", skill: "sentences" },
  pinyin: { instruction: "¿Qué frase es?", skill: "pinyin" },
  audio: { instruction: "¿Qué frase has oído?", skill: "listening" },
};

export const sentenceCard = (kind: string, s: SentenceItem, front: CardFront): Exercise => ({
  ...base(kind, CARD_PROMPTS[front].skill, s, CARD_PROMPTS[front].instruction),
  type: "phrasecard",
  phrase: s,
  front,
});
