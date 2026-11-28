/**
 * Shared domain types. The JSON files in data/lección N/ follow these shapes;
 * see data/instructions.txt for the human/LLM-facing description.
 */

/** One word as written by hand in data/lección N/vocab.json (plus the lesson it belongs to). */
export interface VocabEntry {
  /** Unique across all lessons (progress is stored per id). */
  id: string;
  hanzi: string;
  pinyin: string;
  /** Spanish meaning(s). Several meanings may be separated by "/", ";" or ",". */
  es: string;
  /** Id of its lesson (the lesson number as text, "1", "2"…). Comes from the folder, not from the file. */
  lesson: string;
}

/** An example sentence. `zh` holds the tokens (words + punctuation) that join into the sentence. */
export interface Sentence {
  zh: string[];
  pinyin: string;
  /** The translation, in Spanish (in English when `translationLang` says so). */
  es: string;
  /** Only for phrases (phrases.json) whose sources translate them into English alone. */
  translationLang?: "en";
}

/**
 * A real sentence collected from open corpora (Tatoeba, Wiktionary…) by scripts/build-phrases.ts
 * into data/lección N/phrases.json: every word is in the vocabulary, and the newest one is from
 * that lesson.
 */
export interface Phrase {
  /** Tokens: words of the vocabulary and punctuation. */
  zh: string[];
  pinyin: string;
  /** Spanish, or English when no source translates it into Spanish. */
  translation: string;
  lang: "es" | "en";
  /** Where it comes from: a source id of lib/phrases/sources.ts, with its reference ("tatoeba:1234"). */
  source: string;
  /** Vocabulary ids of its words, in order and without repeats. */
  words: string[];
  /** Id of its lesson. */
  lesson: string;
}

/** Hand-made exercises stored in data/exercises.json (see instructions.txt). */
export type CuratedExercise =
  | {
      type: "fill";
      /** Index into the word's `examples`. */
      example: number;
      /** Token to hide; defaults to the word's own hanzi. */
      blank?: string;
      distractors?: string[];
    }
  | {
      type: "translate";
      example: number;
      direction: "zh-es" | "es-zh";
      distractors?: string[];
      /** Other valid translations: Spanish sentences (zh-es) or Chinese ones (es-zh). */
      accept?: string[];
    }
  | { type: "dialogue"; prompt: Sentence; answer: Sentence; wrong: Sentence[] }
  | { type: "choice"; question: string; options: string[]; answer: string; explanation?: string };

export interface WordSet {
  note?: string;
  examples: Sentence[];
  exercises: CuratedExercise[];
}

export interface ExercisesFile {
  version: number;
  words: Record<string, WordSet>;
}

/** Practice areas: every answer counts for one, for each word it practises (lib/progress/model.ts). */
export type Skill = "meaning" | "listening" | "pinyin" | "writing" | "speaking" | "sentences";

export const SKILLS: { id: Skill; label: string; icon: string }[] = [
  { id: "meaning", label: "Significado", icon: "义" },
  { id: "listening", label: "Escucha", icon: "听" },
  { id: "pinyin", label: "Pinyin y tonos", icon: "音" },
  { id: "writing", label: "Escritura", icon: "写" },
  { id: "speaking", label: "Pronunciación", icon: "说" },
  { id: "sentences", label: "Frases", icon: "句" },
];

/** A dictionary hit from any source. */
export interface DictEntry {
  hanzi: string;
  pinyin: string;
  meaning: string;
  source: "vocab" | "cedict";
  /** Vocab id when source === "vocab". */
  id?: string;
}

/** A lesson = one class = one data/lección N/ folder. */
export interface Lesson {
  /** The lesson number as text ("1", "2"…): used in URLs and stored progress. */
  id: string;
  /** Folder name inside data/ ("lección 1"). */
  folder: string;
  /** The number in the folder name; lessons are shown in this order. */
  number: number;
  words: VocabEntry[];
}
