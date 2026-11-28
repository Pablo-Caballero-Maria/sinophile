/**
 * Exercises of single words, derived from vocab.json alone, so a word is practicable the moment it
 * is added: every combination of what is shown (its hanzi, pinyin, meaning or sound) and what is
 * answered (choosing among options, typing, matching pairs, a self-graded card, writing the hanzi
 * by hand or saying it). lib/exercises/kinds.ts lists which combinations exist.
 */
import { pinyinEquals, toneVariants } from "../pinyin";
import { sample, shuffle } from "../random";
import { hasHan, normalizeLatin, splitMeanings, uniqueBy } from "../text";
import type { Skill, VocabEntry } from "../types";
import { wordKey, type GenContext } from "./pool";
import type { CardFront, Display, Exercise, Option, Prompt, WriteStyle } from "./types";

let counter = 0;
const nextKey = (kind: string) => `${kind}-${++counter}`;

/** The fields every exercise of one word has. */
const base = (kind: string, skill: Skill, word: VocabEntry, instruction: string) => ({
  key: nextKey(kind),
  kind,
  skill,
  wordIds: [word.id],
  items: [wordKey(word)],
  instruction,
});

/* ───────────── wrong options ───────────── */

/** Shares at least one meaning ("hijos (general)" and "niño; hijos"), so it can't be a wrong option. */
export const sameMeaning = (a: VocabEntry, b: VocabEntry): boolean => {
  const meanings = new Set(splitMeanings(a.es).map(normalizeLatin));
  return splitMeanings(b.es).some((m) => meanings.has(normalizeLatin(m)));
};

/** Sounds the same, tones aside (shì / shí): asked by ear or by pinyin, it can't be a wrong option. */
export const sameSound = (a: VocabEntry, b: VocabEntry): boolean => pinyinEquals(a.pinyin, b.pinyin, true);

/**
 * Other words to offer as wrong options, among those that `conflicts` doesn't rule out: the most
 * plausible ones (same lesson, similar length), at random among equals.
 */
export function distractorWords(
  word: VocabEntry,
  ctx: GenContext,
  count: number,
  conflicts: (other: VocabEntry) => boolean,
): VocabEntry[] {
  const candidates = uniqueBy(
    shuffle(ctx.vocab, ctx.random).filter((w) => w.id !== word.id && w.hanzi !== word.hanzi && !conflicts(w)),
    (w) => w.hanzi,
  );
  const distance = (w: VocabEntry) =>
    (w.lesson === word.lesson ? 0 : 1) + Math.abs(w.hanzi.length - word.hanzi.length) * 0.5;
  return candidates.sort((a, b) => distance(a) - distance(b)).slice(0, count);
}

const hanziOption = (w: VocabEntry): Option => ({
  id: w.id,
  display: { kind: "hanzi", text: w.hanzi, pinyin: w.pinyin },
});
const meaningOption = (w: VocabEntry): Option => ({ id: w.id, display: { kind: "text", text: w.es } });
const pinyinOption = (w: VocabEntry): Option => ({ id: w.id, display: { kind: "pinyin", text: w.pinyin } });

/** A choice among the word and three others (null when the vocabulary has too few that fit). */
function choice(
  kind: string,
  skill: Skill,
  word: VocabEntry,
  ctx: GenContext,
  instruction: string,
  prompt: Prompt,
  option: (w: VocabEntry) => Option,
  conflicts: (other: VocabEntry) => boolean,
): Exercise | null {
  const wrong = distractorWords(word, ctx, 3, conflicts);
  if (wrong.length < 3) return null;
  return {
    ...base(kind, skill, word, instruction),
    type: "choice",
    prompt,
    options: shuffle([word, ...wrong], ctx.random).map(option),
    answerId: word.id,
  };
}

/* ───────────── prompts: what the learner is shown ───────────── */

/** The faces of a word, as lib/exercises/kinds.ts names them. */
export type WordFace = "hanzi" | "pinyin" | "meaning" | "sound";

export function wordPrompt(word: VocabEntry, face: WordFace, ctx: GenContext): Prompt {
  switch (face) {
    case "hanzi":
      return { kind: "word", word, showPinyin: ctx.showPinyin };
    case "pinyin":
      return { kind: "pinyin", text: word.pinyin };
    case "meaning":
      return { kind: "text", text: word.es };
    case "sound":
      return { kind: "audio", speak: word.hanzi, reveal: word };
  }
}

/** The hanzi alone, without its pinyin: when the pinyin is the answer. */
const bareHanzi = (word: VocabEntry): Prompt => ({ kind: "word", word, showPinyin: false });

/* ───────────── answers: choosing ───────────── */

/** Hanzi or sound → which of four meanings. */
export const chooseMeaning = (
  kind: string,
  word: VocabEntry,
  from: "hanzi" | "pinyin" | "sound",
  ctx: GenContext,
) =>
  choice(
    kind,
    from === "sound" ? "listening" : "meaning",
    word,
    ctx,
    from === "sound" ? "Escucha y elige el significado" : "¿Qué significa?",
    wordPrompt(word, from, ctx),
    meaningOption,
    // Asked by ear or by pinyin, a word that sounds the same would be right too.
    (w) => sameMeaning(w, word) || (from !== "hanzi" && sameSound(w, word)),
  );

/** Meaning, pinyin or sound → which of four hanzi. */
export const chooseHanzi = (
  kind: string,
  word: VocabEntry,
  from: "meaning" | "pinyin" | "sound",
  ctx: GenContext,
) =>
  choice(
    kind,
    from === "sound" ? "listening" : from === "pinyin" ? "pinyin" : "meaning",
    word,
    ctx,
    from === "sound"
      ? "Escucha y elige lo que oyes"
      : from === "pinyin"
        ? "¿Qué palabra es?"
        : "¿Cómo se dice en chino?",
    wordPrompt(word, from, ctx),
    hanziOption,
    (w) => (from === "meaning" ? sameMeaning(w, word) : sameSound(w, word)),
  );

/** Meaning → which of four pinyin (of other words). */
export const choosePinyinOfMeaning = (kind: string, word: VocabEntry, ctx: GenContext) =>
  choice(
    kind,
    "pinyin",
    word,
    ctx,
    "¿Cómo se dice? Elige el pinyin",
    wordPrompt(word, "meaning", ctx),
    pinyinOption,
    (w) => sameMeaning(w, word) || sameSound(w, word),
  );

/** Hanzi or sound → which pinyin, the right one among others with other tones (or other words). */
export function choosePinyin(
  kind: string,
  word: VocabEntry,
  from: "hanzi" | "sound",
  ctx: GenContext,
): Exercise {
  let wrong = toneVariants(word.pinyin, 3, ctx.random);
  if (wrong.length < 3) {
    const fill = distractorWords(word, ctx, 3, (w) => sameSound(w, word)).map((w) => w.pinyin);
    wrong = [...wrong, ...fill].slice(0, 3);
  }
  const options: Option[] = shuffle(
    [
      { id: "ok", display: { kind: "pinyin", text: word.pinyin } },
      ...wrong.map((p, i) => ({ id: `v${i}`, display: { kind: "pinyin", text: p } as Display })),
    ],
    ctx.random,
  );
  return {
    ...base(
      kind,
      from === "sound" ? "listening" : "pinyin",
      word,
      from === "sound" ? "¿Qué pinyin has oído?" : "¿Cómo se pronuncia?",
    ),
    type: "choice",
    prompt: from === "sound" ? wordPrompt(word, "sound", ctx) : bareHanzi(word),
    options,
    answerId: "ok",
  };
}

/* ───────────── answers: typing ───────────── */

/** Hanzi, pinyin or sound → type the meaning in Spanish. */
export const typeMeaning = (
  kind: string,
  word: VocabEntry,
  from: "hanzi" | "pinyin" | "sound",
  ctx: GenContext,
): Exercise => ({
  ...base(
    kind,
    from === "sound" ? "listening" : "meaning",
    word,
    from === "sound" ? "Escucha y escribe el significado en español" : "Escribe el significado en español",
  ),
  type: "typing",
  prompt: wordPrompt(word, from, ctx),
  mode: "es",
  answers: [word.es, ...splitMeanings(word.es)],
  solution: word.es,
});

const PINYIN_HINT = "(nǐ hǎo o ni3 hao3)";

/** Hanzi, meaning or sound → type the pinyin with its tones. */
export const typePinyin = (
  kind: string,
  word: VocabEntry,
  from: "hanzi" | "meaning" | "sound",
  ctx: GenContext,
): Exercise => ({
  ...base(
    kind,
    from === "sound" ? "listening" : "pinyin",
    word,
    from === "sound"
      ? `Escucha y escribe el pinyin con tonos ${PINYIN_HINT}`
      : from === "meaning"
        ? `Escribe en pinyin, con tonos ${PINYIN_HINT}`
        : `Escribe el pinyin con tonos ${PINYIN_HINT}`,
  ),
  type: "typing",
  prompt: from === "hanzi" ? bareHanzi(word) : wordPrompt(word, from, ctx),
  mode: "pinyin",
  answers: [word.pinyin],
  solution: word.pinyin,
});

/* ───────────── answers: pairs, cards ───────────── */

/** Matching game with up to 5 pairs (hanzi ↔ meaning, or hanzi ↔ pinyin), of distinct words. */
export function matchPairs(
  kind: string,
  words: readonly VocabEntry[],
  ctx: GenContext,
  variant: "es" | "pinyin",
): Exercise | null {
  const right = (w: VocabEntry) => normalizeLatin(variant === "es" ? w.es : w.pinyin);
  const chosen = uniqueBy(
    uniqueBy(sample(words, words.length, ctx.random), (w) => w.hanzi),
    right,
  ).slice(0, 5);
  if (chosen.length < 3) return null;
  return {
    key: nextKey(kind),
    kind,
    skill: variant === "es" ? "meaning" : "pinyin",
    wordIds: chosen.map((w) => w.id),
    items: chosen.map(wordKey),
    instruction:
      variant === "es" ? "Empareja cada palabra con su significado" : "Empareja cada palabra con su pinyin",
    type: "match",
    pairs: chosen.map((w) => ({
      wordId: w.id,
      left: { kind: "hanzi", text: w.hanzi },
      right: variant === "es" ? { kind: "text", text: w.es } : { kind: "pinyin", text: w.pinyin },
    })),
  };
}

/** What each flashcard face asks, and the skill it trains (hearing the word is listening). */
const CARD_PROMPTS: Record<CardFront, { instruction: string; skill: Skill }> = {
  es: { instruction: "¿Cómo se dice en chino?", skill: "meaning" },
  hanzi: { instruction: "¿Cómo se lee y qué significa?", skill: "meaning" },
  pinyin: { instruction: "¿Qué palabra es?", skill: "pinyin" },
  audio: { instruction: "¿Qué palabra has oído?", skill: "listening" },
};

export const flashcard = (kind: string, word: VocabEntry, front: CardFront): Exercise => ({
  ...base(kind, CARD_PROMPTS[front].skill, word, CARD_PROMPTS[front].instruction),
  type: "flashcard",
  word,
  front,
});

/* ───────────── answers: writing and speaking ───────────── */

/** Trace the hanzi over its outline, with its stroke order checked live. */
export const trace = (kind: string, word: VocabEntry): Exercise => ({
  ...base(kind, "writing", word, "Traza siguiendo el orden de los trazos"),
  type: "write",
  word,
  style: "guided",
});

/** What is shown to write a hanzi from memory. */
export type WriteFrom = "meaning" | "pinyin" | "sound";

const FROM_MEMORY: Record<Exclude<WriteStyle, "guided">, Record<WriteFrom, string>> = {
  graded: {
    meaning: "Escribe en hanzi, de memoria",
    pinyin: "Escribe en hanzi lo que dice el pinyin",
    sound: "Escucha y escribe en hanzi lo que oyes",
  },
  free: {
    meaning: "Dibuja de memoria",
    pinyin: "Dibuja de memoria lo que dice el pinyin",
    sound: "Escucha y dibuja de memoria lo que oyes",
  },
};

/** Write the hanzi from memory, shown its meaning or pinyin or hearing it: corrected (graded) or not (free). */
export const writeFromMemory = (
  kind: string,
  word: VocabEntry,
  style: Exclude<WriteStyle, "guided">,
  from: WriteFrom,
  ctx: GenContext,
): Exercise => ({
  ...base(kind, "writing", word, FROM_MEMORY[style][from]),
  type: "write",
  word,
  style,
  prompt: wordPrompt(word, from, ctx),
});

const SPEAK_INSTRUCTIONS: Record<WordFace, string> = {
  hanzi: "Lee en voz alta",
  pinyin: "Lee el pinyin en voz alta",
  meaning: "Dilo en chino, en voz alta",
  sound: "Escucha y repite",
};

/** Say the word aloud, shown its hanzi, its pinyin or its meaning, or after hearing it. */
export const speakWord = (kind: string, word: VocabEntry, from: WordFace, ctx: GenContext): Exercise => ({
  ...base(kind, "speaking", word, SPEAK_INSTRUCTIONS[from]),
  type: "speak",
  prompt: wordPrompt(word, from, ctx),
  hanzi: word.hanzi,
  pinyin: word.pinyin,
  translation: word.es,
});

/** How an option of a lesson's question shows: hanzi, pinyin or plain text. */
export const textDisplay = (text: string): Display =>
  hasHan(text)
    ? { kind: "hanzi", text }
    : /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(text)
      ? { kind: "pinyin", text }
      : { kind: "text", text };
