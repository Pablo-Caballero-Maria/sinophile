"use client";
/**
 * The data that isn't bundled with the app, in React: exercises.json and phrases.json (see
 * load.ts), downloaded and validated by the data worker (src/worker/) so the page stays
 * responsive. TanStack Query asks for each once per page load and keeps it; `useExercises` and
 * `usePhrases` expose the loading state so pages can render skeletons.
 */
import { queryOptions, useQuery } from "@tanstack/react-query";
import { dataWorker } from "../../worker/client";
import { exercisesUnavailable, phrasesUnavailable, type ExercisesData, type PhrasesData } from "./load";

export type { ExercisesData, PhrasesData } from "./load";

/** exercises.json, checked against the lessons (validate.ts keeps every valid exercise). */
export const exercisesQuery = queryOptions({
  queryKey: ["exercises"],
  queryFn: (): Promise<ExercisesData> => dataWorker().exercises(),
});

/** phrases.json, checked against the lessons. */
export const phrasesQuery = queryOptions({
  queryKey: ["phrases"],
  queryFn: (): Promise<PhrasesData> => dataWorker().phrases(),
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
