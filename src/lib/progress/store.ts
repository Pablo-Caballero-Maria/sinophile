"use client";
/**
 * Progress in memory + the actions the UI calls. Signed-in users get it from their account and
 * every change is saved there by lib/account/client.ts (which listens to this store); guests
 * practise without saving.
 */
import { createStore, useStore } from "../store";
import type { Skill } from "../types";
import { emptyProgress, recordAnswer, recordTime, type Progress } from "./model";

export const progressStore = createStore<Progress>(emptyProgress());
/** The progress in a component; with a selector, only that part. */
export function useProgress(): Progress;
export function useProgress<S>(select: (progress: Progress) => S): S;
export function useProgress<S>(select?: (progress: Progress) => S): Progress | S {
  return useStore<Progress, Progress | S>(progressStore, select ?? ((progress) => progress));
}

/** A graded answer about a word (`ms`: the time it took, given for one word of the exercise only). */
export const answer = (wordId: string, skill: Skill, correct: boolean, ms: number) =>
  progressStore.set((p) => recordAnswer(p, wordId, skill, correct, ms));

/** Time spent on a flashcard (they aren't graded). */
export const addPracticeTime = (ms: number) => progressStore.set((p) => recordTime(p, ms));
