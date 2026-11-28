/**
 * Randomness for the exercises: every exercise, word, sentence and option is drawn uniformly, with
 * no weighting by how well something is known. The numbers come from the browser's (or Node's)
 * cryptographic generator, crypto.getRandomValues, rather than Math.random's pseudo-random
 * sequence. Tests pass a seeded generator instead.
 */

/** A source of random numbers in [0, 1), like Math.random. */
export type Random = () => number;

const words = new Uint32Array(2);

/** A uniform number in [0, 1) with 53 random bits (all a double can hold), from crypto.getRandomValues. */
export function secureRandom(): number {
  crypto.getRandomValues(words);
  // 27 + 26 bits → an integer below 2^53, scaled into [0, 1).
  return ((words[0]! >>> 5) * 2 ** 26 + (words[1]! >>> 6)) / 2 ** 53;
}

/** A reproducible generator (mulberry32), so sessions can be replayed in tests. */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** A shuffled copy (Fisher–Yates). */
export function shuffle<T>(items: readonly T[], random: Random = secureRandom): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/** One item, every one equally likely. */
export const pick = <T>(items: readonly T[], random: Random = secureRandom): T =>
  items[Math.floor(random() * items.length)]!;

/** `count` distinct random items. */
export const sample = <T>(items: readonly T[], count: number, random: Random = secureRandom): T[] =>
  shuffle(items, random).slice(0, count);
