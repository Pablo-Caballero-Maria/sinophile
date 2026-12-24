/**
 * How many words of the HSK 2 list the learner knows, for the home page. Which ones each word
 * teaches is worked out when the site is built (scripts/prepare-data.ts, with lib/hsk.ts): the
 * list itself is only needed to show it.
 */
import hsk from "../generated/hsk.json" with { type: "json" };

/** Words of the list. */
export const HSK_TOTAL: number = hsk.total;

/** For words given by their positions in the vocabulary: how many are HSK words, and how many of the list they teach. */
export function hskCount(positions: Iterable<number>): { own: number; known: number } {
  let own = 0;
  const known = new Set<number>();
  for (const position of positions) {
    const [complete, ...taught] = hsk.words[position]!;
    own += complete!;
    for (const word of taught) known.add(word);
  }
  return { own, known: known.size };
}

/** Rounded percentage of `part` in `total` (0 when the total is 0). */
export const percent = (part: number, total: number): number =>
  total ? Math.round((part / total) * 100) : 0;
