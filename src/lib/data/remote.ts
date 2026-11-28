"use client";
/**
 * Runtime-loaded static data (copied to /public/data by scripts/prepare-data.ts):
 * exercises.json and phrases.json (the files of every lesson, keyed by lesson
 * folder; they grow every week). TanStack Query downloads each once per page load
 * and keeps it; `useExercises` and `usePhrases` expose the loading state so pages
 * can render skeletons.
 */
import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ExercisesFile, Phrase } from "../types";
import { z } from "../zod";
import { fetchJson } from "./fetch-json";
import { sanitizeAllExercises, sanitizeAllPhrases, type Issue } from "./validate";
import { LESSONS } from "./vocab";

export interface ExercisesData {
  file: ExercisesFile;
  issues: Issue[];
  /** Vocab ids without an exercise set. */
  missing: string[];
}

/** exercises.json and phrases.json: one entry per lesson folder, each checked in detail by validate.ts. */
const byFolder = z.record(z.string(), z.unknown());

/** exercises.json, checked against the lessons (validate.ts keeps every valid exercise). */
export const exercisesQuery = queryOptions({
  queryKey: ["exercises"],
  queryFn: async (): Promise<ExercisesData> =>
    sanitizeAllExercises(byFolder.parse(await fetchJson("/data/exercises.json")), LESSONS),
});

/** What the app works with when exercises.json can't be loaded: no exercises, and why. */
export const exercisesUnavailable = (error: unknown): ExercisesData => ({
  file: { version: 1, words: {} },
  issues: [{ level: "error", message: `No se pudieron cargar los ejercicios: ${String(error)}` }],
  missing: [],
});

export interface PhrasesData {
  phrases: Phrase[];
  issues: Issue[];
}

/** phrases.json: one entry per lesson folder, each checked by validate.ts. */
export const phrasesQuery = queryOptions({
  queryKey: ["phrases"],
  queryFn: async (): Promise<PhrasesData> =>
    sanitizeAllPhrases(byFolder.parse(await fetchJson("/data/phrases.json")), LESSONS),
});

/** What the app works with when phrases.json can't be loaded: no phrases, and why. */
export const phrasesUnavailable = (error: unknown): PhrasesData => ({
  phrases: [],
  issues: [{ level: "error", message: `No se pudieron cargar las frases: ${String(error)}` }],
});

export interface RemoteState<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
}

/** The exercises; if they can't be loaded, none (with the reason among the issues). */
export function useExercises(): RemoteState<ExercisesData> {
  const query = useQuery(exercisesQuery);
  return {
    data: query.data ?? (query.error ? exercisesUnavailable(query.error) : null),
    error: query.error,
    loading: query.isPending,
  };
}

/**
 * The real phrases; if they can't be loaded, none (with the reason among the issues). With
 * `enabled` false nothing is downloaded (a session that doesn't use them).
 */
export function usePhrases(enabled = true): RemoteState<PhrasesData> {
  const query = useQuery({ ...phrasesQuery, enabled });
  return {
    data: query.data ?? (query.error ? phrasesUnavailable(query.error) : null),
    error: query.error,
    loading: enabled && query.isPending,
  };
}
