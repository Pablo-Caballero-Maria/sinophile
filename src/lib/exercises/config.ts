/**
 * What a practice session includes, chosen on the practice screen (/practicar): the lessons and
 * one of its two modes. "clase" mixes every kind of exercise (kinds.ts), with the lessons' own
 * (exercises.json) half of the time; "infinito" turns flashcards from the Spanish to the hanzi and
 * the pinyin, of words, sentences or both. A word's page has its own sessions: "clase" with that
 * word alone, and "escritura", its writing exercises.
 *
 * The lessons and the cards' contents are kept with the account's settings.
 *
 * Pure and light (zod only): the API validates the settings with it too.
 */
import { z } from "../zod.ts";

export type Mode = "clase" | "infinito" | "escritura";
const MODES: readonly Mode[] = ["clase", "infinito", "escritura"];

/** What the flashcards are of: single words, or whole sentences (the lessons' examples and real phrases). */
export type Content = "words" | "sentences";
export const CONTENTS: readonly Content[] = ["words", "sentences"];
export const CONTENT_LABELS: Record<Content, string> = { words: "Palabras", sentences: "Frases" };

/** The choices of the practice screen, as the settings keep them. */
export interface PracticeSettings {
  /** Lesson ids; empty = every lesson. */
  lessons: string[];
  /** What the flashcards of "infinito" are of. */
  contents: Content[];
}

/** A session's: the same, plus its mode and the words of a word's page. */
export interface PracticeConfig extends PracticeSettings {
  mode: Mode;
  /** Specific word ids; when there are some, they are practised instead of the lessons. */
  words: string[];
}

export const DEFAULT_PRACTICE: PracticeSettings = { lessons: [], contents: [...CONTENTS] };

/* ───────────── what can be practised now ───────────── */

/** A face of a word or sentence: shown in the question, or asked for in the answer. */
export type Face = "hanzi" | "pinyin" | "meaning" | "sound";
export const FACES: readonly Face[] = ["hanzi", "pinyin", "meaning", "sound"];

/** How the answer is given. */
export type Method = "choice" | "typing" | "tiles" | "match" | "write" | "speak" | "card";

/** The kind of exercise as far as the device matters (kinds.ts has the rest). */
export interface KindShape {
  id: string;
  prompt: Face;
  /** What it asks for: one face, or several (a card's back). */
  answers: readonly Face[];
  method: Method;
}

/** What the device can do now: sound may be off (silent mode) and speaking needs a microphone. */
export interface Environment {
  silent: boolean;
  speechInput: boolean;
}

/** Can this kind be practised now? In silent mode nothing is listened to or said aloud. */
export function isAvailable(kind: KindShape, env: Environment): boolean {
  if (env.silent && (kind.prompt === "sound" || kind.answers.includes("sound"))) return false;
  return kind.method !== "speak" || env.speechInput;
}

/* ───────────── validation (settings, URLs) ───────────── */

const ID_RE = /^[A-Za-z0-9_-]{1,100}$/;

const ids = z
  .array(z.unknown())
  .transform((list) =>
    [...new Set(list.filter((v): v is string => typeof v === "string" && ID_RE.test(v)))].slice(0, 200),
  )
  .catch([]);

/** Unknown contents are dropped; without any left (or with a wrong type), all of them. */
const contents = z
  .array(z.unknown())
  .transform((list) => CONTENTS.filter((c) => list.includes(c)))
  .refine((list) => list.length > 0)
  .catch([...CONTENTS]);

export const practiceSettingsSchema = z
  .object({ lessons: ids, contents })
  .catch(() => structuredClone(DEFAULT_PRACTICE)) satisfies z.ZodType<PracticeSettings>;

/* ───────────── URLs: /sesion?modo=…&l=lessons&id=words&contenido=… ───────────── */

/** The link to a session; without lessons or words it practises every lesson. */
export function sessionHref(
  mode: Mode,
  { lessons = [], words = [], contents = [...CONTENTS] }: Partial<Omit<PracticeConfig, "mode">> = {},
): string {
  const params = new URLSearchParams({ modo: mode });
  if (lessons.length) params.set("l", lessons.join(","));
  if (words.length) params.set("id", words.join(","));
  if (mode === "infinito" && contents.length < CONTENTS.length) params.set("contenido", contents.join(","));
  return `/sesion?${params.toString().replaceAll("%2C", ",")}`;
}

const list = (value: string | null) => value?.split(",").filter(Boolean);

/** A session's choices from its query string: what's missing (or wrong) is the default. */
export function parsePracticeQuery(params: URLSearchParams): PracticeConfig {
  return {
    ...practiceSettingsSchema.parse({
      lessons: list(params.get("l")),
      contents: list(params.get("contenido")),
    }),
    mode: MODES.find((mode) => mode === params.get("modo")) ?? "clase",
    words: ids.parse(list(params.get("id"))),
  };
}
