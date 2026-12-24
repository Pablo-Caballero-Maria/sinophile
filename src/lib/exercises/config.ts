/**
 * What a practice session includes, chosen on the practice screen (/practicar): the lessons and
 * one of its two modes. "clase" mixes every kind of exercise (kinds.ts), with the lessons' own
 * (exercises.json) half of the time; "infinito" turns flashcards from the Spanish to the hanzi and
 * the pinyin, of words, sentences or both.
 *
 * The lessons and the cards' contents are kept with the account's settings.
 *
 * Pure and light: the API validates the settings with it too.
 */

export type Mode = "clase" | "infinito";
const MODES: readonly Mode[] = ["clase", "infinito"];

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

/** A session's: the same, plus its mode. */
export interface PracticeConfig extends PracticeSettings {
  mode: Mode;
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

/** The practice's choices, checked: unknown values are dropped, and a wrong type (or no contents) is the default. */
export function sanitizePractice(raw: unknown): PracticeSettings {
  const given = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  const lessons = listOf(given.lessons).filter((v): v is string => typeof v === "string" && ID_RE.test(v));
  const chosen = listOf(given.contents);
  const contents = CONTENTS.filter((c) => chosen.includes(c));
  return {
    lessons: [...new Set(lessons)].slice(0, 200),
    contents: contents.length ? contents : [...CONTENTS],
  };
}

/* ───────────── URLs: /sesion?modo=…&l=lessons&contenido=… ───────────── */

/** The link to a session; without lessons it practises every one. */
export function sessionHref(
  mode: Mode,
  { lessons = [], contents = [...CONTENTS] }: Partial<PracticeSettings> = {},
): string {
  const params = new URLSearchParams({ modo: mode });
  if (lessons.length) params.set("l", lessons.join(","));
  if (mode === "infinito" && contents.length < CONTENTS.length) params.set("contenido", contents.join(","));
  return `/sesion?${params.toString().replaceAll("%2C", ",")}`;
}

const list = (value: string | null) => value?.split(",").filter(Boolean);

/** A session's choices from its query string: what's missing (or wrong) is the default. */
export function parsePracticeQuery(params: URLSearchParams): PracticeConfig {
  return {
    ...sanitizePractice({ lessons: list(params.get("l")), contents: list(params.get("contenido")) }),
    mode: MODES.find((mode) => mode === params.get("modo")) ?? "clase",
  };
}
