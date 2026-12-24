/**
 * Randomness for the exercises: every exercise, word, sentence and option is drawn uniformly, with
 * no weighting by how well something is known. The numbers come from the browser's (or Node's)
 * cryptographic generator, crypto.getRandomValues, rather than Math.random's pseudo-random
 * sequence. Tests pass a seeded generator instead.
 */

/** A source of random numbers in [0, 1), like Math.random. */
export type Random = () => number;

/** Random bits asked for in batches: a call to the generator costs far more than the bits it gives. */
const words = new Uint32Array(256);
let next = words.length;

/** A uniform number in [0, 1) with 53 random bits (all a double can hold), from crypto.getRandomValues. */
export function secureRandom(): number {
  if (next === words.length) {
    crypto.getRandomValues(words);
    next = 0;
  }
  // 27 + 26 bits → an integer below 2^53, scaled into [0, 1).
  return ((words[next++]! >>> 5) * 2 ** 26 + (words[next++]! >>> 6)) / 2 ** 53;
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

/**
 * Up to `count` distinct random items that `accept` takes, asked about one by one in random order:
 * the list is shuffled (and its items checked) only as far as needed.
 */
export function sampleWhere<T>(
  items: readonly T[],
  count: number,
  accept: (item: T) => boolean,
  random: Random = secureRandom,
): T[] {
  const left = [...items];
  const taken: T[] = [];
  for (let end = left.length; end > 0 && taken.length < count; end--) {
    const i = Math.floor(random() * end);
    const item = left[i]!;
    left[i] = left[end - 1]!;
    if (accept(item)) taken.push(item);
  }
  return taken;
}

/** `count` distinct random items. */
export const sample = <T>(items: readonly T[], count: number, random: Random = secureRandom): T[] =>
  sampleWhere(items, count, () => true, random);
