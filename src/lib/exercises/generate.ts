/**
 * The practice's exercises, one at a time and at random: every exercise is of one of the kinds the
 * learner included (kinds.ts, config.ts), all equally likely, about a word or sentence of the
 * session's pool drawn at random too. Nothing is weighted by how well it is known (there is no
 * spaced repetition): only the previous exercise's word or sentence is left out of the next draw
 * when there are others.
 */
import { pick } from "../random";
import { includes, unavailability, type Environment, type PracticeSettings } from "./config";
import { KINDS, type ExerciseKind } from "./kinds";
import type { GenContext, Pool } from "./pool";
import type { Exercise } from "./types";

/** The kinds a session gives: those the choices include that can be practised now. */
export const sessionKinds = (choices: PracticeSettings, env: Environment): ExerciseKind[] =>
  KINDS.filter((kind) => includes(choices, kind) && unavailability(kind, env) === null);

/**
 * The next exercise: a kind drawn at random among `kinds`, built from the pool; if the pool can't
 * make one of that kind (no sentences in these lessons, too few words for four options…), another
 * kind is drawn. Null when none can be made.
 */
export function nextExercise(kinds: readonly ExerciseKind[], pool: Pool, ctx: GenContext): Exercise | null {
  const left = [...kinds];
  while (left.length) {
    const kind = pick(left, ctx.random);
    const exercise = kind.build(pool, ctx);
    if (exercise) return exercise;
    left.splice(left.indexOf(kind), 1);
  }
  return null;
}

/** The kinds the pool can make an exercise of (one attempt each): what the practice screen offers. */
export const buildableKinds = (kinds: readonly ExerciseKind[], pool: Pool, ctx: GenContext): Set<string> =>
  new Set(kinds.filter((kind) => kind.build(pool, ctx) !== null).map((kind) => kind.id));
