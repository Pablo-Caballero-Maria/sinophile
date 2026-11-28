/**
 * Downloading the data that isn't bundled with the app (copied to /public/data by
 * scripts/prepare-data.ts): exercises.json and phrases.json, the files of every lesson keyed by
 * lesson folder (they grow every week), checked in detail by validate.ts. Pure apart from the
 * `fetchJson` it is given: the data worker (src/worker/) runs it off the page's main thread.
 */
import type { ExercisesFile, Phrase } from "../types.ts";
import { z } from "../zod.ts";
import { fetchJson as defaultFetchJson } from "./fetch-json.ts";
import { sanitizeAllExercises, sanitizeAllPhrases, type Issue } from "./validate.ts";
import { LESSONS } from "./vocab.ts";

export type FetchJson = (url: string) => Promise<unknown>;

export interface ExercisesData {
  file: ExercisesFile;
  issues: Issue[];
  /** Vocab ids without an exercise set. */
  missing: string[];
}

export interface PhrasesData {
  phrases: Phrase[];
  issues: Issue[];
}

/** exercises.json and phrases.json: one entry per lesson folder, each checked in detail by validate.ts. */
const byFolder = z.record(z.string(), z.unknown());

/** exercises.json, checked against the lessons (validate.ts keeps every valid exercise). */
export const loadExercises = async (fetchJson: FetchJson = defaultFetchJson): Promise<ExercisesData> =>
  sanitizeAllExercises(byFolder.parse(await fetchJson("/data/exercises.json")), LESSONS);

/** phrases.json, checked against the lessons. */
export const loadPhrases = async (fetchJson: FetchJson = defaultFetchJson): Promise<PhrasesData> =>
  sanitizeAllPhrases(byFolder.parse(await fetchJson("/data/phrases.json")), LESSONS);

/** What the app works with when exercises.json can't be loaded: no exercises, and why. */
export const exercisesUnavailable = (error: unknown): ExercisesData => ({
  file: { version: 1, words: {} },
  issues: [{ level: "error", message: `No se pudieron cargar los ejercicios: ${String(error)}` }],
  missing: [],
});

/** What the app works with when phrases.json can't be loaded: no phrases, and why. */
export const phrasesUnavailable = (error: unknown): PhrasesData => ({
  phrases: [],
  issues: [{ level: "error", message: `No se pudieron cargar las frases: ${String(error)}` }],
});
