/**
 * What a practice will give with some choices, as the practice screen shows it: the words and
 * sentences it draws from, and every kind of exercise the choices let in, ticked or excluded one by
 * one, with the reason it won't come up when it can't (silent mode, no microphone, nothing of that
 * kind in these lessons).
 */
import { VOCAB_BY_ID, wordsOfLessons } from "../data/vocab";
import type { VocabEntry } from "../types";
import { includes, unavailability, type Environment, type PracticeConfig } from "./config";
import { KINDS, type ExerciseKind } from "./kinds";
import type { GenContext, Pool } from "./pool";

/** The words a practice is about: the chosen words, or those of the chosen lessons (all when none). */
export function selectWords(config: Pick<PracticeConfig, "lessons" | "words">): VocabEntry[] {
  if (config.words.length)
    return config.words.map((id) => VOCAB_BY_ID.get(id)).filter((w): w is VocabEntry => !!w);
  return wordsOfLessons(config.lessons);
}

export interface KindRow {
  kind: ExerciseKind;
  /** Ticked (not excluded on its own). */
  included: boolean;
  /** Why it won't come up even if ticked, or null. */
  reason: string | null;
}

export interface PracticePlan {
  /** Every kind the content, faces and ways chosen let in. */
  rows: KindRow[];
  /** How many kinds will come up. */
  active: number;
}

/**
 * The plan of a practice. Without a pool (the lessons' data still loading) every kind is assumed
 * possible; with one, each kind is tried once to see whether the pool can make it.
 */
export function planPractice(
  config: PracticeConfig,
  env: Environment,
  pool: Pool | null,
  ctx: GenContext,
): PracticePlan {
  const rows = KINDS.filter((kind) => includes({ ...config, excluded: [] }, kind)).map((kind): KindRow => {
    const reason =
      unavailability(kind, env) ??
      (pool && kind.build(pool, ctx) === null ? "nada de este tipo en esta selección" : null);
    return { kind, included: !config.excluded.includes(kind.id), reason };
  });
  return { rows, active: rows.filter((r) => r.included && r.reason === null).length };
}
