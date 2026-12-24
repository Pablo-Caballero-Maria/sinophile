/**
 * Progress in memory + the actions the UI calls. Signed-in users get it from their account and
 * every change is saved there by lib/account/client.ts (which listens to this store); guests
 * practise without saving.
 */
import { createStore, useStore } from "../store";
import type { Skill } from "../types";
import { emptyProgress, recordAnswers, recordTime, type Progress } from "./model";

export const progressStore = createStore<Progress>(emptyProgress());
/** The progress in a component; with a selector, only that part. */
export function useProgress(): Progress;
export function useProgress<S>(select: (progress: Progress) => S): S;
export function useProgress<S>(select?: (progress: Progress) => S): Progress | S {
  return useStore<Progress, Progress | S>(progressStore, select ?? ((progress) => progress));
}

/** The graded answers of an exercise, about its word or words (`ms`: the time it took). */
export const answer = (answers: readonly { wordId: string; correct: boolean }[], skill: Skill, ms: number) =>
  progressStore.set((p) => recordAnswers(p, answers, skill, ms));

/** Time spent on a flashcard (they aren't graded). */
export const addPracticeTime = (ms: number) => progressStore.set((p) => recordTime(p, ms));
