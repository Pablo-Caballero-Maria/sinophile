/**
 * Every kind of exercise a session can give: what it shows of a word or sentence (its hanzi, its
 * pinyin, its meaning or its sound), what it asks for and how it's answered, and how it is built
 * from the session's pool, at random. generate.ts says which ones each mode gives.
 */
import type { Exercise, SentenceItem } from "./types";
import type { Content, KindShape } from "./config";
import { dialogue, fillBlank, question } from "./curated";
import { drawItem, sentenceKey, wordKey, type GenContext, type Pool } from "./pool";
import { buildChinese, buildTranslation, chooseSentence, sentenceCard, speakSentence } from "./sentences";
import {
  chooseHanzi,
  chooseMeaning,
  choosePinyin,
  choosePinyinOfMeaning,
  matchPairs,
  speakWord,
  typeMeaning,
  typePinyin,
  wordCard,
  writeFromMemory,
  writeOverOutline,
} from "./words";
import type { VocabEntry } from "../types";

export interface ExerciseKind extends KindShape {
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

type Definition = KindShape & { build: (id: string) => ExerciseKind["build"] };

const define = (definitions: Definition[]): readonly ExerciseKind[] =>
  definitions.map(({ build, ...kind }) => ({ ...kind, build: build(kind.id) }));

/** The lessons' own exercises (exercises.json): blanks, dialogues, questions and translations with tiles. */
export const CLASS_KINDS = define([
  {
    id: "sentence-translated",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "tiles",
    build: ofSentence((s, ctx, k) => buildTranslation(k, s, ctx)),
  },
  {
    id: "class-fill",
    prompt: "hanzi",
    answers: ["hanzi"],
    method: "choice",
    build: ofClass("fill", ({ word, set, exercise }, ctx, k) => fillBlank(k, word, set, exercise, ctx)),
  },
  {
    id: "class-dialogue",
    prompt: "hanzi",
    answers: ["hanzi"],
    method: "choice",
    build: ofClass("dialogue", ({ word, exercise }, ctx, k) => dialogue(k, word, exercise, ctx)),
  },
  {
    id: "sentence-built",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "tiles",
    build: ofSentence((s, ctx, k) => buildChinese(k, "sentences", s, "meaning", ctx)),
  },
  {
    id: "class-question",
    prompt: "meaning",
    answers: ["hanzi", "pinyin", "meaning"],
    method: "choice",
    build: ofClass("choice", ({ word, exercise }, ctx, k) => question(k, word, exercise, ctx)),
  },
]);

/** The rest: every face of a word from every other one, and the lessons' sentences read, heard and said. */
export const OTHER_KINDS = define([
  /* ── words ── */
  {
    id: "hanzi-meaning",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "choice",
    build: ofWord((w, ctx, k) => chooseMeaning(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-meaning-typed",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "typing",
    build: ofWord((w, ctx, k) => typeMeaning(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-meaning-pairs",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "match",
    build: (k) => (pool, ctx) => matchPairs(k, pool.words, ctx, "es"),
  },
  {
    id: "hanzi-pinyin",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "choice",
    build: ofWord((w, ctx, k) => choosePinyin(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-pinyin-typed",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "typing",
    build: ofWord((w, ctx, k) => typePinyin(k, w, "hanzi", ctx)),
  },
  {
    id: "hanzi-pinyin-pairs",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "match",
    build: (k) => (pool, ctx) => matchPairs(k, pool.words, ctx, "pinyin"),
  },
  {
    id: "hanzi-traced",
    prompt: "hanzi",
    answers: ["hanzi"],
    method: "write",
    build: ofWord((w, _ctx, k) => writeOverOutline(k, w)),
  },
  {
    id: "hanzi-spoken",
    prompt: "hanzi",
    answers: ["sound"],
    method: "speak",
    build: ofWord((w, ctx, k) => speakWord(k, w, "hanzi", ctx)),
  },
  {
    id: "meaning-hanzi",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "choice",
    build: ofWord((w, ctx, k) => chooseHanzi(k, w, "meaning", ctx)),
  },
  {
    id: "meaning-pinyin",
    prompt: "meaning",
    answers: ["pinyin"],
    method: "choice",
    build: ofWord((w, ctx, k) => choosePinyinOfMeaning(k, w, ctx)),
  },
  {
    id: "meaning-pinyin-typed",
    prompt: "meaning",
    answers: ["pinyin"],
    method: "typing",
    build: ofWord((w, ctx, k) => typePinyin(k, w, "meaning", ctx)),
  },
  {
    id: "meaning-drawn",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "write",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "meaning", ctx)),
  },
  {
    id: "meaning-spoken",
    prompt: "meaning",
    answers: ["sound"],
    method: "speak",
    build: ofWord((w, ctx, k) => speakWord(k, w, "meaning", ctx)),
  },
  {
    id: "pinyin-hanzi",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "choice",
    build: ofWord((w, ctx, k) => chooseHanzi(k, w, "pinyin", ctx)),
  },
  {
    id: "pinyin-meaning",
    prompt: "pinyin",
    answers: ["meaning"],
    method: "choice",
    build: ofWord((w, ctx, k) => chooseMeaning(k, w, "pinyin", ctx)),
  },
  {
    id: "pinyin-meaning-typed",
    prompt: "pinyin",
    answers: ["meaning"],
    method: "typing",
    build: ofWord((w, ctx, k) => typeMeaning(k, w, "pinyin", ctx)),
  },
  {
    id: "pinyin-drawn",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "write",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "pinyin", ctx)),
  },
  {
    id: "pinyin-spoken",
    prompt: "pinyin",
    answers: ["sound"],
    method: "speak",
    build: ofWord((w, ctx, k) => speakWord(k, w, "pinyin", ctx)),
  },
  {
    id: "sound-hanzi",
    prompt: "sound",
    answers: ["hanzi"],
    method: "choice",
    build: ofWord((w, ctx, k) => chooseHanzi(k, w, "sound", ctx)),
  },
  {
    id: "sound-meaning",
    prompt: "sound",
    answers: ["meaning"],
    method: "choice",
    build: ofWord((w, ctx, k) => chooseMeaning(k, w, "sound", ctx)),
  },
  {
    id: "sound-meaning-typed",
    prompt: "sound",
    answers: ["meaning"],
    method: "typing",
    build: ofWord((w, ctx, k) => typeMeaning(k, w, "sound", ctx)),
  },
  {
    id: "sound-pinyin",
    prompt: "sound",
    answers: ["pinyin"],
    method: "choice",
    build: ofWord((w, ctx, k) => choosePinyin(k, w, "sound", ctx)),
  },
  {
    id: "sound-pinyin-typed",
    prompt: "sound",
    answers: ["pinyin"],
    method: "typing",
    build: ofWord((w, ctx, k) => typePinyin(k, w, "sound", ctx)),
  },
  {
    id: "sound-drawn",
    prompt: "sound",
    answers: ["hanzi"],
    method: "write",
    build: ofWord((w, ctx, k) => writeFromMemory(k, w, "sound", ctx)),
  },
  {
    id: "sound-repeated",
    prompt: "sound",
    answers: ["sound"],
    method: "speak",
    build: ofWord((w, ctx, k) => speakWord(k, w, "sound", ctx)),
  },

  /* ── sentences ── */
  {
    id: "sentence-meaning",
    prompt: "hanzi",
    answers: ["meaning"],
    method: "choice",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "sentences", s, "hanzi", "meaning", ctx)),
  },
  {
    id: "sentence-pinyin",
    prompt: "hanzi",
    answers: ["pinyin"],
    method: "choice",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "pinyin", s, "hanzi", "pinyin", ctx)),
  },
  {
    id: "sentence-read-aloud",
    prompt: "hanzi",
    answers: ["sound"],
    method: "speak",
    build: ofSentence((s, _ctx, k) => speakSentence(k, s, "hanzi")),
  },
  {
    id: "sentence-hanzi",
    prompt: "meaning",
    answers: ["hanzi"],
    method: "choice",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "sentences", s, "meaning", "hanzi", ctx)),
  },
  {
    id: "sentence-pinyin-hanzi",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "choice",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "pinyin", s, "pinyin", "hanzi", ctx)),
  },
  {
    id: "sentence-pinyin-built",
    prompt: "pinyin",
    answers: ["hanzi"],
    method: "tiles",
    build: ofSentence((s, ctx, k) => buildChinese(k, "pinyin", s, "pinyin", ctx)),
  },
  {
    id: "sentence-pinyin-meaning",
    prompt: "pinyin",
    answers: ["meaning"],
    method: "choice",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "pinyin", s, "pinyin", "meaning", ctx)),
  },
  {
    id: "sentence-pinyin-spoken",
    prompt: "pinyin",
    answers: ["sound"],
    method: "speak",
    build: ofSentence((s, _ctx, k) => speakSentence(k, s, "pinyin")),
  },
  {
    id: "sentence-heard",
    prompt: "sound",
    answers: ["hanzi"],
    method: "choice",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "listening", s, "sound", "hanzi", ctx)),
  },
  {
    id: "sentence-dictation",
    prompt: "sound",
    answers: ["hanzi"],
    method: "tiles",
    build: ofSentence((s, ctx, k) => buildChinese(k, "listening", s, "sound", ctx)),
  },
  {
    id: "sentence-heard-meaning",
    prompt: "sound",
    answers: ["meaning"],
    method: "choice",
    build: ofSentence((s, ctx, k) => chooseSentence(k, "listening", s, "sound", "meaning", ctx)),
  },
  {
    id: "sentence-repeated",
    prompt: "sound",
    answers: ["sound"],
    method: "speak",
    build: ofSentence((s, _ctx, k) => speakSentence(k, s, "sound")),
  },
]);

/** The flashcards of "infinito": from the Spanish to the hanzi and the pinyin. */
export const CARD_KINDS: Record<Content, readonly ExerciseKind[]> = {
  words: define([
    {
      id: "word-card",
      prompt: "meaning",
      answers: ["hanzi", "pinyin"],
      method: "card",
      build: ofWord((w, _ctx, k) => wordCard(k, w)),
    },
  ]),
  sentences: define([
    {
      id: "sentence-card",
      prompt: "meaning",
      answers: ["hanzi", "pinyin"],
      method: "card",
      build: ofSentence((s, _ctx, k) => sentenceCard(k, s)),
    },
  ]),
};
