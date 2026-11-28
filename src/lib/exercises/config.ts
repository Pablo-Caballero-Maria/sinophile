/**
 * What a practice session includes, chosen on the practice screen (/practicar) and kept with the
 * account's settings: the lessons (or the words), what to practise (words, sentences) and which
 * combinations of exercise. Every exercise shows one face of a word or sentence (its hanzi, its
 * pinyin, its meaning or its sound) and asks for another one in some way (choosing, typing,
 * tiles…); lib/exercises/kinds.ts lists every combination that exists, and a kind of exercise is
 * included when what it shows, what it asks for and how are all ticked, and it isn't excluded on
 * its own.
 *
 * Pure and light (zod only): the API validates the settings with it too.
 */
import { z } from "../zod.ts";

/** What is practised: single words, or whole sentences (real phrases and the lessons' examples). */
export type Content = "words" | "sentences";
export const CONTENTS: readonly Content[] = ["words", "sentences"];

/** A face of a word or sentence: shown in the question, or asked for in the answer. */
export type Face = "hanzi" | "pinyin" | "meaning" | "sound";
export const FACES: readonly Face[] = ["hanzi", "pinyin", "meaning", "sound"];

/**
 * How the answer is given. Saying it aloud is the only way to answer with the sound, so "speak"
 * isn't among the choices: the sound in "what you answer" stands for it.
 */
export type Method = "choice" | "typing" | "tiles" | "match" | "card" | "trace" | "draw" | "sketch" | "speak";
export const METHODS: readonly Exclude<Method, "speak">[] = [
  "choice",
  "typing",
  "tiles",
  "match",
  "card",
  "trace",
  "draw",
  "sketch",
];

export const CONTENT_LABELS: Record<Content, string> = { words: "Palabras", sentences: "Frases" };

/** The faces as the question shows them… */
export const PROMPT_LABELS: Record<Face, string> = {
  hanzi: "Hanzi (leer)",
  pinyin: "Pinyin",
  meaning: "Significado",
  sound: "Sonido (escuchar)",
};

/** …and as the answer gives them. */
export const ANSWER_LABELS: Record<Face, string> = {
  hanzi: "Hanzi (escribir o reconocer)",
  pinyin: "Pinyin y tonos",
  meaning: "Significado (traducir)",
  sound: "Pronunciación (hablar)",
};

export const METHOD_LABELS: Record<Method, string> = {
  choice: "Elegir entre opciones",
  typing: "Teclear",
  tiles: "Ordenar fichas",
  match: "Emparejar",
  card: "Tarjetas (te autoevalúas)",
  trace: "Trazar (escritura guiada)",
  draw: "Escribir de memoria (se corrige)",
  sketch: "Dibujar de memoria (sin corregir)",
  speak: "Hablar",
};

/** The choices of the practice screen, as the settings keep them. */
export interface PracticeSettings {
  /** Lesson ids; empty = every lesson. */
  lessons: string[];
  contents: Content[];
  /** What the questions may show. */
  prompts: Face[];
  /** What the answers may ask for. */
  answers: Face[];
  methods: Exclude<Method, "speak">[];
  /** Kinds of exercise left out one by one (ids of kinds.ts). */
  excluded: string[];
}

/** A session's: the same, plus the words of a word's page ("Practicar esta palabra"). */
export interface PracticeConfig extends PracticeSettings {
  /** Specific word ids; when there are some, they are practised instead of the lessons. */
  words: string[];
}

/** Everything but pronunciation, which needs a microphone (tick it on the practice screen). */
export const DEFAULT_PRACTICE: PracticeSettings = {
  lessons: [],
  contents: [...CONTENTS],
  prompts: [...FACES],
  answers: ["hanzi", "pinyin", "meaning"],
  methods: [...METHODS],
  excluded: [],
};

/** The kind of exercise as the filters see it (kinds.ts has the rest). */
export interface KindShape {
  id: string;
  content: Content;
  prompt: Face;
  /** What it asks for: one face, or several (a card's back). */
  answers: readonly Face[];
  method: Method;
}

/** Is a kind of exercise included by these choices? */
export const includes = (choices: PracticeSettings, kind: KindShape): boolean =>
  choices.contents.includes(kind.content) &&
  choices.prompts.includes(kind.prompt) &&
  kind.answers.some((face) => choices.answers.includes(face)) &&
  (kind.method === "speak" || (choices.methods as readonly Method[]).includes(kind.method)) &&
  !choices.excluded.includes(kind.id);

/** What the device can do now: sound may be off (silent mode) and speaking needs a microphone. */
export interface Environment {
  silent: boolean;
  speechInput: boolean;
}

/** Why a kind can't be practised now, or null when it can. */
export function unavailability(kind: KindShape, env: Environment): string | null {
  const sound = kind.prompt === "sound" || kind.answers.includes("sound");
  if (sound && env.silent) return "en modo silencioso no hay sonido";
  if (kind.method === "speak" && !env.speechInput) return "este navegador no puede usar el micrófono";
  return null;
}

/* ───────────── validation (settings, URLs) ───────────── */

const ID_RE = /^[A-Za-z0-9_-]{1,100}$/;

/** A list of `values` (in their order, no repeats); anything unknown is dropped, a wrong type is `fallback`. */
const subset = <T extends string>(values: readonly T[], fallback: readonly T[]) =>
  z
    .array(z.unknown())
    .transform((list) => values.filter((v) => list.includes(v)))
    .catch([...fallback]);

const ids = z
  .array(z.unknown())
  .transform((list) =>
    [...new Set(list.filter((v): v is string => typeof v === "string" && ID_RE.test(v)))].slice(0, 200),
  )
  .catch([]);

export const practiceSettingsSchema = z
  .object({
    lessons: ids,
    contents: subset(CONTENTS, DEFAULT_PRACTICE.contents),
    prompts: subset(FACES, DEFAULT_PRACTICE.prompts),
    answers: subset(FACES, DEFAULT_PRACTICE.answers),
    methods: subset(METHODS, DEFAULT_PRACTICE.methods),
    excluded: ids,
  })
  .catch(() => structuredClone(DEFAULT_PRACTICE)) satisfies z.ZodType<PracticeSettings>;

/** Keeps only known, well-typed choices; anything else falls back to the default. */
export const sanitizePractice = (raw: unknown): PracticeSettings =>
  practiceSettingsSchema.parse(raw ?? DEFAULT_PRACTICE);

/* ───────────── URLs: /sesion?… and /practicar?… ───────────── */

/** The query parameter of each choice. */
const PARAMS = {
  lessons: "l",
  words: "id",
  contents: "contenido",
  prompts: "ves",
  answers: "respondes",
  methods: "forma",
  excluded: "sin",
} as const satisfies Record<keyof PracticeConfig, string>;

const list = (value: string | null) => (value === null ? undefined : value.split(",").filter(Boolean));

/** The query string of a session: only what differs from the defaults (a lesson's page links with `?l=3`). */
export function practiceQuery(config: PracticeConfig): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(PARAMS) as (keyof PracticeConfig)[]) {
    const value = config[key];
    const fallback = key === "words" ? [] : DEFAULT_PRACTICE[key];
    if (value.join() !== fallback.join()) params.set(PARAMS[key], value.join(","));
  }
  return params.toString().replaceAll("%2C", ",");
}

/** A session's choices from its query string: what's missing (or wrong) is the default. */
export function parsePracticeQuery(params: URLSearchParams): PracticeConfig {
  const raw = Object.fromEntries(
    (Object.keys(PARAMS) as (keyof PracticeConfig)[]).map((key) => [key, list(params.get(PARAMS[key]))]),
  );
  const choices = sanitizePractice({
    ...DEFAULT_PRACTICE,
    ...Object.fromEntries(Object.entries(raw).filter(([, v]) => v)),
  });
  return { ...choices, words: ids.parse(raw.words ?? []) };
}
