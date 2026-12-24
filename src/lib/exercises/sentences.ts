/**
 * Exercises of whole sentences: the real phrases of phrases.json (collected from open corpora by
 * scripts/build-phrases.ts) and the example sentences of the lessons (exercises.json). Each one
 * credits every word of its sentence, and the tiles exercises accept the other right answers a
 * lesson gives.
 */
import { sampleWhere, shuffle } from "../random";
import { isPunctuation, normalizeLatin, normalizeZh, spanishWords } from "../text";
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

/** What sentences are compared by, worked out once each. */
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

/** Something worked out from a list of sentences, once per list. */
function oncePerList<T>(make: (sentences: readonly SentenceItem[]) => T) {
  const made = new WeakMap<readonly SentenceItem[], T>();
  return (sentences: readonly SentenceItem[]): T => {
    let value = made.get(sentences);
    if (value === undefined) made.set(sentences, (value = make(sentences)));
    return value;
  };
}

/** The sentences of each word (by its id). */
const byWord = oncePerList((sentences) => {
  const index = new Map<string, SentenceItem[]>();
  for (const s of sentences)
    for (const id of s.words) {
      const list = index.get(id);
      if (list) list.push(s);
      else index.set(id, [s]);
    }
  return index;
});

/**
 * `count` other sentences to offer as wrong options: with another meaning, text and pinyin,
 * preferring those that share words with it (harder to tell apart).
 */
function wrongSentences(s: SentenceItem, ctx: GenContext, count: number): SentenceItem[] {
  const own = comparableOf(s);
  const meanings = new Set([own.meaning]);
  const texts = new Set([own.text]);
  const fits = (p: SentenceItem) => {
    const { meaning, text, sound } = comparableOf(p);
    if (meanings.has(meaning) || texts.has(text) || sound === own.sound) return false;
    meanings.add(meaning);
    texts.add(text);
    return true;
  };
  const shared = new Map<SentenceItem, number>();
  const index = byWord(ctx.sentences);
  for (const id of s.words) for (const p of index.get(id) ?? []) shared.set(p, (shared.get(p) ?? 0) + 1);
  const groups: SentenceItem[][] = [];
  for (const [p, words] of shared) (groups[words] ??= []).push(p);

  const wrong: SentenceItem[] = [];
  const take = (from: readonly SentenceItem[], accept: (p: SentenceItem) => boolean) => {
    if (wrong.length < count) wrong.push(...sampleWhere(from, count - wrong.length, accept, ctx.random));
  };
  for (let words = groups.length - 1; words > 0; words--) take(groups[words] ?? [], fits);
  take(ctx.sentences, (p) => !shared.has(p) && fits(p));
  return wrong;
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
  let extra = s.distractors?.zh ?? [];
  if (extra.length === 0) {
    const text = chinese(s);
    const some = (count: number, sameLesson: boolean) =>
      sampleWhere(
        ctx.vocab,
        count,
        (w) => (w.lesson === s.lesson) === sameLesson && !text.includes(w.hanzi),
        ctx.random,
      );
    const near = some(2, true);
    extra = [...near, ...some(2 - near.length, false)].map((w) => w.hanzi);
  }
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

/** Every word of the translations of a list of sentences. */
const translationWords = oncePerList((sentences) => sentences.flatMap((s) => spanishWords(s.translation)));

/** `count` different words of other translations, none of them among `words` (normalised). */
function otherWords(words: ReadonlySet<string>, ctx: GenContext, count: number): string[] {
  const seen = new Set(words);
  const fits = (word: string) => {
    const form = normalizeLatin(word);
    return !seen.has(form) && Boolean(seen.add(form));
  };
  return sampleWhere(translationWords(ctx.sentences), count, fits, ctx.random);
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
