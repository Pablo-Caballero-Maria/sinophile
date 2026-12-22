/**
 * A session's exercises, one at a time and at random. Its mode says which kinds it gives, in
 * groups: a group is drawn first and then a kind of it, all equally likely, so the lessons' own
 * exercises are half of a class although there are far more kinds of the others (and words and
 * sentences, half and half of the cards). The word or sentence is drawn at random too. Nothing is
 * weighted by how well it is known (there is no spaced repetition): only the previous exercise's
 * word or sentence is left out of the next draw when there are others.
 */
import { pick } from "../random";
import { isAvailable, type Environment, type PracticeConfig } from "./config";
import { CARD_KINDS, CLASS_KINDS, OTHER_KINDS, type ExerciseKind } from "./kinds";
import type { GenContext, Pool } from "./pool";
import type { Exercise } from "./types";

/** Kinds of exercise by groups, each group as likely as the others. */
export type KindGroups = readonly (readonly ExerciseKind[])[];

const groupsOf = ({ mode, contents }: Pick<PracticeConfig, "mode" | "contents">): KindGroups => {
  switch (mode) {
    case "clase":
      return [CLASS_KINDS, OTHER_KINDS];
    case "infinito":
      return contents.map((content) => CARD_KINDS[content]);
    case "escritura":
      return [OTHER_KINDS.filter((kind) => kind.method === "write")];
  }
};

/** The kinds a session gives: those of its mode that can be practised now. */
export const sessionKinds = (
  config: Pick<PracticeConfig, "mode" | "contents">,
  env: Environment,
): KindGroups => groupsOf(config).map((kinds) => kinds.filter((kind) => isAvailable(kind, env)));

/**
 * The next exercise: a group and a kind of it drawn at random, built from the pool; if the pool
 * can't make one of that kind (no sentences in these lessons, too few words for four options…),
 * another is drawn. Null when none can be made.
 */
export function nextExercise(groups: KindGroups, pool: Pool, ctx: GenContext): Exercise | null {
  let left = groups.map((kinds) => [...kinds]).filter((kinds) => kinds.length);
  while (left.length) {
    const kinds = pick(left, ctx.random);
    const kind = pick(kinds, ctx.random);
    const exercise = kind.build(pool, ctx);
    if (exercise) return exercise;
    kinds.splice(kinds.indexOf(kind), 1);
    left = left.filter((group) => group.length);
  }
  return null;
}
