/** Runtime exercise model consumed by the session player and the exercise components. */
import type { Sentence, Skill, VocabEntry } from "../types";

/** Something shown as a prompt or option. */
export type Display =
  | { kind: "hanzi"; text: string; pinyin?: string }
  | { kind: "text"; text: string }
  | { kind: "pinyin"; text: string };

export interface Option {
  id: string;
  display: Display;
}

export type Prompt =
  /** Big hanzi of a word, with speaker button. */
  | { kind: "word"; word: VocabEntry; showPinyin: boolean }
  /** Spanish text or a question. */
  | { kind: "text"; text: string }
  /** Pinyin alone: which word or sentence it spells is the question. */
  | { kind: "pinyin"; text: string }
  /** Hidden text to listen to; revealed after answering. */
  | { kind: "audio"; speak: string; reveal: Sentence | VocabEntry }
  /** A Chinese sentence, optionally with a blank and a translation hint. */
  | { kind: "sentence"; sentence: Sentence; blank?: number; showTranslation: boolean };

/**
 * A sentence to practise: a real phrase (phrases.json, collected from open corpora) or an example
 * sentence of the lessons (exercises.json). Real phrases are of this shape already.
 */
export interface SentenceItem {
  /** Tokens: words and punctuation. */
  zh: string[];
  pinyin: string;
  /** Spanish, or English when no source translates it into Spanish. */
  translation: string;
  lang: "es" | "en";
  /** Vocabulary ids of its words (credited when it is answered). */
  words: string[];
  lesson: string;
  /** A source id of lib/phrases/sources.ts with its reference ("tatoeba:1234"), or "clase". */
  source: string;
  /** Other right translations, and wrong tiles to offer (from the lessons' exercises). */
  accept?: { zh: string[]; es: string[] };
  distractors?: { zh: string[]; es: string[] };
}

interface Base {
  /** Unique within a session. */
  key: string;
  /** What the kind of exercise is (lib/exercises/kinds.ts). */
  kind: string;
  skill: Skill;
  /** Words credited when this exercise is graded. */
  wordIds: string[];
  /** What it practises (keys of pool.ts: its words, its sentence): the next exercise avoids them. */
  items: string[];
  /** Spanish instruction shown above the exercise. */
  instruction: string;
}

/**
 * How a hanzi is written:
 *  - guided: traced over the outline, with the stroke order checked live;
 *  - graded: drawn from memory on a blank grid, then corrected against the real strokes;
 *  - free: drawn from memory with no correction (the hanzi is revealed to compare by eye).
 */
export type WriteStyle = "guided" | "graded" | "free";

/**
 * The face a flashcard starts on; the back shows the rest (hanzi, pinyin, Spanish and the
 * pronunciation button). Sentence cards use the same faces, "es" being the translation.
 */
export type CardFront = "es" | "hanzi" | "pinyin" | "audio";

export type Exercise =
  | (Base & { type: "choice"; prompt: Prompt; options: Option[]; answerId: string; explanation?: string })
  | (Base & { type: "match"; pairs: { wordId: string; left: Display; right: Display }[] })
  | (Base & {
      type: "tiles";
      prompt: Prompt;
      lang: "zh" | "es" | "en";
      tiles: string[];
      answers: string[];
      solution: string;
    })
  | (Base & { type: "typing"; prompt: Prompt; mode: "pinyin" | "es"; answers: string[]; solution: string })
  /** `prompt`: what is shown to write from (the meaning, the pinyin, the sound); none when tracing. */
  | (Base & { type: "write"; word: VocabEntry; style: WriteStyle; prompt?: Prompt })
  /** Say `hanzi` aloud; `prompt` is what is shown first (the rest is revealed on answering). */
  | (Base & { type: "speak"; prompt: Prompt; hanzi: string; pinyin: string; translation: string })
  | (Base & { type: "flashcard"; word: VocabEntry; front: CardFront })
  /** A flashcard of a whole sentence. */
  | (Base & { type: "phrasecard"; phrase: SentenceItem; front: CardFront });

export type ExerciseType = Exercise["type"];

/** What an exercise component reports when the learner answers. */
export interface AnswerResult {
  correct: boolean;
  /** Learner's answer as text (for the feedback). */
  given?: string;
  /** Correct solution as text. */
  solution?: string;
  /** Extra feedback line ("¡Ojo con los tonos!"). */
  note?: string;
  /** Per-word correctness (match exercises); overrides `correct` for the statistics. */
  perWord?: Record<string, boolean>;
}
