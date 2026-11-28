/**
 * Every kind of exercise the practice can give: what it shows of a word or sentence (its hanzi,
 * its pinyin, its meaning or its sound), what it asks for and how it's answered (config.ts names
 * them), and how it is built from the session's pool, at random. The practice screen lists them,
 * and the session draws one of the included kinds at random for every exercise (generate.ts).
 */
import type { Exercise, SentenceItem } from "./types";
import type { Content, Face, KindShape, Method } from "./config";
import { dialogue, fillBlank, question } from "./curated";
import { drawItem, sentenceKey, wordKey, type GenContext, type Pool } from "./pool";
import { buildChinese, buildTranslation, chooseSentence, sentenceCard, speakSentence } from "./sentences";
import {
  chooseHanzi,
  chooseMeaning,
  choosePinyin,
  choosePinyinOfMeaning,
  flashcard,
  matchPairs,
  speakWord,
  trace,
  typeMeaning,
  typePinyin,
  writeFromMemory,
} from "./words";
import type { VocabEntry } from "../types";

export interface ExerciseKind extends KindShape {
  /** What it is, for the practice screen ("Ves el hanzi y eliges qué significa"). */
  label: string;
  /** One exercise of this kind from the pool (null when the pool can't make one). */
  build(pool: Pool, ctx: GenContext): Exercise | null;
}

type Builder<T> = (item: T, ctx: GenContext, kind: string) => Exercise | null;

/** A kind of exercise of one word of the pool, drawn at random. */
const ofWord =
  (make: Builder<VocabEntry>) =>
  (id: string) =>
  (pool: Pool, ctx: GenContext): Exercise | null => {
    const word = drawItem(pool.words, wordKey, ctx);
    return word ? make(word, ctx, id) : null;
  };

/** A kind of exercise of one sentence of the pool, drawn at random. */
const ofSentence =
  (make: Builder<SentenceItem>) =>
  (id: string) =>
  (pool: Pool, ctx: GenContext): Exercise | null => {
    const sentence = drawItem(pool.sentences, sentenceKey, ctx);
    return sentence ? make(sentence, ctx, id) : null;
  };

/** A kind of the lessons' own exercises (exercises.json) of type `type`, one drawn at random. */
const ofClass =
  <T extends Pool["curated"][number]["exercise"]["type"]>(
    type: T,
    make: (
      entry: Pool["curated"][number] & {
        exercise: Extract<Pool["curated"][number]["exercise"], { type: T }>;
      },
      ctx: GenContext,
      kind: string,
    ) => Exercise | null,
  ) =>
  (id: string) =>
  (pool: Pool, ctx: GenContext): Exercise | null => {
    const entries = pool.curated.filter((c) => c.exercise.type === type) as Parameters<typeof make>[0][];
    const entry = drawItem(entries, (c) => wordKey(c.word), ctx);
    return entry ? make(entry, ctx, id) : null;
  };

interface Definition {
  id: string;
  content: Content;
  prompt: Face;
  answers: Face[];
  method: Method;
  label: string;
  build: (id: string) => (pool: Pool, ctx: GenContext) => Exercise | null;
}

const DEFINITIONS: Definition[] = [
  /* ── words: the hanzi is shown ── */
  {
    id: "hanzi-meaning",
    content: "words",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "choice",
    label: "Ves el hanzi y eliges qué significa",
    build: ofWord((w, ctx, k) => chooseMeaning(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-meaning-typed",
    content: "words",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "typing",
    label: "Ves el hanzi y escribes qué significa",
    build: ofWord((w, ctx, k) => typeMeaning(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-meaning-pairs",
    content: "words",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "match",
    label: "Emparejas hanzi y significados",
    build: (k) => (pool, ctx) => matchPairs(k, pool.words, ctx, "es"),
  },
  {
    id: "hanzi-pinyin",
    content: "words",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "choice",
    label: "Ves el hanzi y eliges cómo se pronuncia (los tonos)",
    build: ofWord((w, ctx, k) => choosePinyin(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-pinyin-typed",
    content: "words",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "typing",
    label: "Ves el hanzi y escribes su pinyin con tonos",
    build: ofWord((w, ctx, k) => typePinyin(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-pinyin-pairs",
    content: "words",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "match",
    label: "Emparejas hanzi y pinyin",
    build: (k) => (pool, ctx) => matchPairs(k, pool.words, ctx, "pinyin"),
  },
  {
    id: "hanzi-card",
    content: "words",
    prompt: "hanzi",
    answers: ["pinyin", "meaning"],
    method: "card",
    label: "Tarjeta: ves el hanzi y recuerdas su pinyin y qué significa",
    build: ofWord((w, _ctx, k) => flashcard(k, w, "hanzi")),
  },
  {
    id: "hanzi-traced",
    content: "words",
    prompt: "hanzi",
    answers: ["hanzi"],
    method: "trace",
    label: "Trazas el hanzi sobre la plantilla, con el orden de los trazos",
    build: ofWord((w, _ctx, k) => trace(k, w)),
  },
  {
    id: "hanzi-spoken",
    content: "words",
    prompt: "hanzi",
    answers: ["sound"],
    method: "speak",
    label: "Ves el hanzi y lo lees en voz alta",
    build: ofWord((w, ctx, k) => speakWord(k, w, "hanzi", ctx)),
  },

  /* ── words: the meaning is shown ── */
  {
    id: "meaning-hanzi",
    content: "words",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "choice",
    label: "Ves el significado y eliges el hanzi",
    build: ofWord((w, ctx, k) => chooseHanzi(k, w, "meaning", ctx)),
  },
  {
    id: "meaning-pinyin",
    content: "words",
    prompt: "meaning",
    answers: ["pinyin"],
    method: "choice",
    label: "Ves el significado y eliges el pinyin",
    build: ofWord((w, ctx, k) => choosePinyinOfMeaning(k, w, ctx)),
  },
  {
    id: "meaning-pinyin-typed",
    content: "words",
    prompt: "meaning",
    answers: ["pinyin"],
    method: "typing",
    label: "Ves el significado y escribes el pinyin con tonos",
    build: ofWord((w, ctx, k) => typePinyin(k, w, "meaning", ctx)),
  },
  {
    id: "meaning-drawn",
    content: "words",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "draw",
    label: "Ves el significado y escribes el hanzi de memoria, y se corrige",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "graded", "meaning", ctx)),
  },
  {
    id: "meaning-sketched",
    content: "words",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "sketch",
    label: "Ves el significado y dibujas el hanzi de memoria, sin corrección",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "free", "meaning", ctx)),
  },
  {
    id: "meaning-card",
    content: "words",
    prompt: "meaning",
    answers: ["hanzi", "pinyin"],
    method: "card",
    label: "Tarjeta: ves el significado y recuerdas el hanzi y el pinyin",
    build: ofWord((w, _ctx, k) => flashcard(k, w, "es")),
  },
  {
    id: "meaning-spoken",
    content: "words",
    prompt: "meaning",
    answers: ["sound"],
    method: "speak",
    label: "Ves el significado y lo dices en chino",
    build: ofWord((w, ctx, k) => speakWord(k, w, "meaning", ctx)),
  },

  /* ── words: the pinyin is shown ── */
  {
    id: "pinyin-hanzi",
    content: "words",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "choice",
    label: "Ves el pinyin y eliges el hanzi",
    build: ofWord((w, ctx, k) => chooseHanzi(k, w, "pinyin", ctx)),
  },
  {
    id: "pinyin-meaning",
    content: "words",
    prompt: "pinyin",
    answers: ["meaning"],
    method: "choice",
    label: "Ves el pinyin y eliges qué significa",
    build: ofWord((w, ctx, k) => chooseMeaning(k, w, "pinyin", ctx)),
  },
  {
    id: "pinyin-meaning-typed",
    content: "words",
    prompt: "pinyin",
    answers: ["meaning"],
    method: "typing",
    label: "Ves el pinyin y escribes qué significa",
    build: ofWord((w, ctx, k) => typeMeaning(k, w, "pinyin", ctx)),
  },
  {
    id: "pinyin-drawn",
    content: "words",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "draw",
    label: "Ves el pinyin y escribes el hanzi de memoria, y se corrige",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "graded", "pinyin", ctx)),
  },
  {
    id: "pinyin-sketched",
    content: "words",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "sketch",
    label: "Ves el pinyin y dibujas el hanzi de memoria, sin corrección",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "free", "pinyin", ctx)),
  },
  {
    id: "pinyin-card",
    content: "words",
    prompt: "pinyin",
    answers: ["hanzi", "meaning"],
    method: "card",
    label: "Tarjeta: ves el pinyin y recuerdas el hanzi y qué significa",
    build: ofWord((w, _ctx, k) => flashcard(k, w, "pinyin")),
  },
  {
    id: "pinyin-spoken",
    content: "words",
    prompt: "pinyin",
    answers: ["sound"],
    method: "speak",
    label: "Ves el pinyin y lo lees en voz alta",
    build: ofWord((w, ctx, k) => speakWord(k, w, "pinyin", ctx)),
  },

  /* ── words: the sound is heard ── */
  {
    id: "sound-hanzi",
    content: "words",
    prompt: "sound",
    answers: ["hanzi"],
    method: "choice",
    label: "Oyes la palabra y eliges el hanzi",
    build: ofWord((w, ctx, k) => chooseHanzi(k, w, "sound", ctx)),
  },
  {
    id: "sound-meaning",
    content: "words",
    prompt: "sound",
    answers: ["meaning"],
    method: "choice",
    label: "Oyes la palabra y eliges qué significa",
    build: ofWord((w, ctx, k) => chooseMeaning(k, w, "sound", ctx)),
  },
  {
    id: "sound-meaning-typed",
    content: "words",
    prompt: "sound",
    answers: ["meaning"],
    method: "typing",
    label: "Oyes la palabra y escribes qué significa",
    build: ofWord((w, ctx, k) => typeMeaning(k, w, "sound", ctx)),
  },
  {
    id: "sound-pinyin",
    content: "words",
    prompt: "sound",
    answers: ["pinyin"],
    method: "choice",
    label: "Oyes la palabra y eliges su pinyin (los tonos)",
    build: ofWord((w, ctx, k) => choosePinyin(k, w, "sound", ctx)),
  },
  {
    id: "sound-pinyin-typed",
    content: "words",
    prompt: "sound",
    answers: ["pinyin"],
    method: "typing",
    label: "Oyes la palabra y escribes su pinyin (dictado)",
    build: ofWord((w, ctx, k) => typePinyin(k, w, "sound", ctx)),
  },
  {
    id: "sound-drawn",
    content: "words",
    prompt: "sound",
    answers: ["hanzi"],
    method: "draw",
    label: "Oyes la palabra y escribes el hanzi de memoria, y se corrige (dictado)",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "graded", "sound", ctx)),
  },
  {
    id: "sound-sketched",
    content: "words",
    prompt: "sound",
    answers: ["hanzi"],
    method: "sketch",
    label: "Oyes la palabra y dibujas el hanzi de memoria, sin corrección",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "free", "sound", ctx)),
  },
  {
    id: "sound-card",
    content: "words",
    prompt: "sound",
    answers: ["hanzi", "pinyin", "meaning"],
    method: "card",
    label: "Tarjeta: oyes la palabra y recuerdas el hanzi, el pinyin y qué significa",
    build: ofWord((w, _ctx, k) => flashcard(k, w, "audio")),
  },
  {
    id: "sound-repeated",
    content: "words",
    prompt: "sound",
    answers: ["sound"],
    method: "speak",
    label: "Oyes la palabra y la repites",
    build: ofWord((w, ctx, k) => speakWord(k, w, "sound", ctx)),
  },

  /* ── sentences: the hanzi is shown ── */
  {
    id: "sentence-meaning",
    content: "sentences",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "choice",
    label: "Lees la frase y eliges qué significa",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "sentences", s, "hanzi", "meaning", ctx)),
  },
  {
    id: "sentence-translated",
    content: "sentences",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "tiles",
    label: "Lees la frase y la traduces con fichas",
    build: ofSentence((s, ctx, k) => buildTranslation(k, s, ctx)),
  },
  {
    id: "sentence-pinyin",
    content: "sentences",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "choice",
    label: "Lees la frase y eliges cómo se lee (su pinyin)",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "pinyin", s, "hanzi", "pinyin", ctx)),
  },
  {
    id: "sentence-card",
    content: "sentences",
    prompt: "hanzi",
    answers: ["pinyin", "meaning"],
    method: "card",
    label: "Tarjeta: lees la frase y recuerdas su pinyin y qué significa",
    build: ofSentence((s, _ctx, k) => sentenceCard(k, s, "hanzi")),
  },
  {
    id: "sentence-read-aloud",
    content: "sentences",
    prompt: "hanzi",
    answers: ["sound"],
    method: "speak",
    label: "Lees la frase en voz alta",
    build: ofSentence((s, _ctx, k) => speakSentence(k, s, "hanzi")),
  },
  {
    id: "class-fill",
    content: "sentences",
    prompt: "hanzi",
    answers: ["hanzi"],
    method: "choice",
    label: "Completas una frase de clase con la palabra que falta",
    build: ofClass("fill", ({ word, set, exercise }, ctx, k) => fillBlank(k, word, set, exercise, ctx)),
  },
  {
    id: "class-dialogue",
    content: "sentences",
    prompt: "hanzi",
    answers: ["hanzi"],
    method: "choice",
    label: "Eliges la respuesta adecuada en un diálogo de clase",
    build: ofClass("dialogue", ({ word, exercise }, ctx, k) => dialogue(k, word, exercise, ctx)),
  },

  /* ── sentences: the translation is shown ── */
  {
    id: "sentence-hanzi",
    content: "sentences",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "choice",
    label: "Ves la traducción y eliges la frase en chino",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "sentences", s, "meaning", "hanzi", ctx)),
  },
  {
    id: "sentence-built",
    content: "sentences",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "tiles",
    label: "Ves la traducción y montas la frase en chino con fichas",
    build: ofSentence((s, ctx, k) => buildChinese(k, "sentences", s, "meaning", ctx)),
  },
  {
    id: "sentence-meaning-card",
    content: "sentences",
    prompt: "meaning",
    answers: ["hanzi", "pinyin"],
    method: "card",
    label: "Tarjeta: ves la traducción y recuerdas la frase en chino",
    build: ofSentence((s, _ctx, k) => sentenceCard(k, s, "es")),
  },
  {
    id: "class-question",
    content: "sentences",
    prompt: "meaning",
    answers: ["hanzi", "pinyin", "meaning"],
    method: "choice",
    label: "Respondes preguntas de clase (clasificadores, tonos, significados…)",
    build: ofClass("choice", ({ word, exercise }, ctx, k) => question(k, word, exercise, ctx)),
  },

  /* ── sentences: the pinyin is shown ── */
  {
    id: "sentence-pinyin-hanzi",
    content: "sentences",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "choice",
    label: "Ves el pinyin de una frase y eliges la frase en hanzi",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "pinyin", s, "pinyin", "hanzi", ctx)),
  },
  {
    id: "sentence-pinyin-built",
    content: "sentences",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "tiles",
    label: "Ves el pinyin de una frase y la montas en hanzi con fichas",
    build: ofSentence((s, ctx, k) => buildChinese(k, "pinyin", s, "pinyin", ctx)),
  },
  {
    id: "sentence-pinyin-meaning",
    content: "sentences",
    prompt: "pinyin",
    answers: ["meaning"],
    method: "choice",
    label: "Ves el pinyin de una frase y eliges qué significa",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "pinyin", s, "pinyin", "meaning", ctx)),
  },
  {
    id: "sentence-pinyin-card",
    content: "sentences",
    prompt: "pinyin",
    answers: ["hanzi", "meaning"],
    method: "card",
    label: "Tarjeta: ves el pinyin de una frase y recuerdas sus hanzi y qué significa",
    build: ofSentence((s, _ctx, k) => sentenceCard(k, s, "pinyin")),
  },
  {
    id: "sentence-pinyin-spoken",
    content: "sentences",
    prompt: "pinyin",
    answers: ["sound"],
    method: "speak",
    label: "Lees en voz alta el pinyin de una frase",
    build: ofSentence((s, _ctx, k) => speakSentence(k, s, "pinyin")),
  },

  /* ── sentences: the sound is heard ── */
  {
    id: "sentence-heard",
    content: "sentences",
    prompt: "sound",
    answers: ["hanzi"],
    method: "choice",
    label: "Oyes una frase y eliges cuál es",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "listening", s, "sound", "hanzi", ctx)),
  },
  {
    id: "sentence-dictation",
    content: "sentences",
    prompt: "sound",
    answers: ["hanzi"],
    method: "tiles",
    label: "Oyes una frase y la montas con fichas (dictado)",
    build: ofSentence((s, ctx, k) => buildChinese(k, "listening", s, "sound", ctx)),
  },
  {
    id: "sentence-heard-meaning",
    content: "sentences",
    prompt: "sound",
    answers: ["meaning"],
    method: "choice",
    label: "Oyes una frase y eliges qué significa",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "listening", s, "sound", "meaning", ctx)),
  },
  {
    id: "sentence-sound-card",
    content: "sentences",
    prompt: "sound",
    answers: ["hanzi", "pinyin", "meaning"],
    method: "card",
    label: "Tarjeta: oyes una frase y recuerdas qué dice",
    build: ofSentence((s, _ctx, k) => sentenceCard(k, s, "audio")),
  },
  {
    id: "sentence-repeated",
    content: "sentences",
    prompt: "sound",
    answers: ["sound"],
    method: "speak",
    label: "Oyes una frase y la repites",
    build: ofSentence((s, _ctx, k) => speakSentence(k, s, "sound")),
  },
];

/** Every kind of exercise, in the order the practice screen lists them. */
export const KINDS: readonly ExerciseKind[] = DEFINITIONS.map(({ build, ...kind }) => ({
  ...kind,
  build: build(kind.id),
}));

export const KIND_BY_ID: ReadonlyMap<string, ExerciseKind> = new Map(KINDS.map((k) => [k.id, k]));
