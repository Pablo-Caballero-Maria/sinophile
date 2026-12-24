/**
 * Progress model: what is stored with each account (MongoDB, see src/server/), plus pure
 * functions to update it and derive statistics. It only records what was practised: how many
 * answers (and how many right) per word and skill and per day, and the time spent. Nothing in it
 * decides what comes next (the practice is random, lib/exercises/generate.ts) and there are no
 * points, streaks or achievements.
 *
 * Merge-friendly by design: per-day counters merge with max, per-item ones by last writer, so two
 * devices (or a partial update, see diffProgress) never lose work.
 */
import { dayKey } from "../text.ts";
import type { Lesson, Skill, VocabEntry } from "../types.ts";

export interface DayStats {
  /** Graded answers, and how many were right. */
  answered: number;
  correct: number;
  /** Milliseconds practised. */
  ms: number;
}

/** Compact on purpose: thousands of these live in the stored progress. */
export interface ItemStats {
  /** times answered */
  s: number;
  /** times right */
  c: number;
  /** last answer's timestamp (ms), used to merge two devices' copies */
  t: number;
}

export interface Progress {
  version: 2;
  updatedAt: string;
  days: Record<string, DayStats>;
  /** key: `${wordId}:${skill}` */
  items: Record<string, ItemStats>;
}

export const emptyProgress = (): Progress => ({
  version: 2,
  updatedAt: new Date(0).toISOString(),
  days: {},
  items: {},
});

/* ───────────── parsing untrusted JSON (API bodies, stored documents, imported files) ───────────── */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** Keys are stored as MongoDB field names: no ".", no "$". */
const ITEM_KEY_RE = /^[A-Za-z0-9_-]{1,100}:(meaning|listening|pinyin|writing|speaking|sentences)$/;
const count = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const shortText = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 100;

function reviveMap<T>(raw: unknown, keyRe: RegExp, revive: (value: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    const parsed = keyRe.test(key) ? revive(value) : null;
    if (parsed !== null) out[key] = parsed;
  }
  return out;
}

const reviveDay = (v: unknown): DayStats | null =>
  isObj(v)
    ? { answered: count(v.answered), correct: Math.min(count(v.correct), count(v.answered)), ms: count(v.ms) }
    : null;

const reviveItem = (v: unknown): ItemStats | null =>
  isObj(v) ? { s: count(v.s), c: Math.min(count(v.c), count(v.s)), t: count(v.t) } : null;

/**
 * Strict, tolerant parse of untrusted JSON into a Progress: malformed entries and unsafe keys are
 * dropped, unknown fields ignored. Never throws. The progress of the versions before 1.4 (with
 * XP, streaks, achievements, records, exams and spaced-repetition boxes) keeps its answers.
 */
export function reviveProgress(raw: unknown): Progress {
  const base = emptyProgress();
  if (!isObj(raw)) return base;
  return {
    version: 2,
    updatedAt: shortText(raw.updatedAt) ? raw.updatedAt : base.updatedAt,
    days: reviveMap(raw.days, DAY_RE, reviveDay),
    items: reviveMap(raw.items, ITEM_KEY_RE, reviveItem),
  };
}

/** True when nothing has been practised yet. */
export const isEmptyProgress = (p: Progress): boolean =>
  Object.keys(p.days).length === 0 && Object.keys(p.items).length === 0;

/**
 * The part of `next` that changed since `prev` (entries are compared by reference: the update
 * functions below only replace what they touch). Merging the result into a copy of `prev` with
 * mergeProgress gives `next`, which is how the app saves progress without uploading the whole
 * document.
 */
export function diffProgress(prev: Progress, next: Progress): Progress {
  const changed = <V>(a: Record<string, V>, b: Record<string, V>) =>
    Object.fromEntries(Object.entries(b).filter(([k, v]) => a[k] !== v));
  return {
    version: 2,
    updatedAt: next.updatedAt,
    days: changed(prev.days, next.days),
    items: changed(prev.items, next.items),
  };
}

/** Combines two progress snapshots (two devices, or a stored document and a change) without losing work. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const days: Progress["days"] = { ...a.days };
  for (const [day, s] of Object.entries(b.days)) {
    const o = days[day];
    days[day] = o
      ? {
          answered: Math.max(o.answered, s.answered),
          correct: Math.max(o.correct, s.correct),
          ms: Math.max(o.ms, s.ms),
        }
      : s;
  }
  const items: Progress["items"] = { ...a.items };
  for (const [key, item] of Object.entries(b.items)) {
    const o = items[key];
    items[key] = !o || item.t > o.t ? item : o;
  }
  return { version: 2, updatedAt: a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt, days, items };
}

/* ───────────── updates (pure: return a new object) ───────────── */

const itemKey = (wordId: string, skill: Skill) => `${wordId}:${skill}`;
const emptyDay = (): DayStats => ({ answered: 0, correct: 0, ms: 0 });
const touch = (p: Progress): Progress => ({ ...p, updatedAt: new Date().toISOString() });

/** The graded answers of an exercise, about one word or several, in a skill; it took `ms`. */
export function recordAnswers(
  p: Progress,
  answers: readonly { wordId: string; correct: boolean }[],
  skill: Skill,
  ms: number,
  today = dayKey(),
  now = Date.now(),
): Progress {
  const items = { ...p.items };
  const day = { ...(p.days[today] ?? emptyDay()) };
  day.ms += ms;
  for (const { wordId, correct } of answers) {
    const key = itemKey(wordId, skill);
    const item = items[key];
    const right = correct ? 1 : 0;
    items[key] = { s: (item?.s ?? 0) + 1, c: (item?.c ?? 0) + right, t: now };
    day.answered++;
    day.correct += right;
  }
  return touch({ ...p, items, days: { ...p.days, [today]: day } });
}

/** One graded answer. */
export const recordAnswer = (
  p: Progress,
  wordId: string,
  skill: Skill,
  correct: boolean,
  ms: number,
  today?: string,
  now?: number,
): Progress => recordAnswers(p, [{ wordId, correct }], skill, ms, today, now);

/** Time spent on something ungraded (flashcards). */
export function recordTime(p: Progress, ms: number, today = dayKey()): Progress {
  const day = p.days[today] ?? emptyDay();
  return touch({ ...p, days: { ...p.days, [today]: { ...day, ms: day.ms + ms } } });
}

/* ───────────── statistics ───────────── */

export interface Tally {
  answered: number;
  correct: number;
}

const add = (a: Tally, b: Pick<ItemStats, "s" | "c">): Tally => ({
  answered: a.answered + b.s,
  correct: a.correct + b.c,
});
const none = (): Tally => ({ answered: 0, correct: 0 });

/** Accuracy 0-1 of a tally (null without answers). */
export const ratio = (t: Tally): number | null => (t.answered ? t.correct / t.answered : null);

export const itemOf = (p: Progress, wordId: string, skill: Skill): ItemStats | undefined =>
  p.items[itemKey(wordId, skill)];

const NONE: Tally = none();
/** The tallies of every word, by the items they come from: worked out once for each change. */
const wordTallies = new WeakMap<Progress["items"], Map<string, Tally>>();

function talliesOf({ items }: Progress): Map<string, Tally> {
  let tallies = wordTallies.get(items);
  if (!tallies) {
    wordTallies.set(items, (tallies = new Map()));
    for (const key in items) {
      const { s, c } = items[key]!;
      if (!s) continue;
      const wordId = key.slice(0, key.lastIndexOf(":"));
      const tally = tallies.get(wordId);
      if (tally) {
        tally.answered += s;
        tally.correct += c;
      } else tallies.set(wordId, { answered: s, correct: c });
    }
  }
  return tallies;
}

/** Every answer about a word, in any skill. */
export const wordTally = (p: Progress, wordId: string): Readonly<Tally> => talliesOf(p).get(wordId) ?? NONE;

export const isPractised = (p: Progress, wordId: string): boolean => talliesOf(p).has(wordId);

/** The ids of the words that have been practised. */
export const practisedWords = (p: Progress): Iterable<string> => talliesOf(p).keys();

/** Every answer of a skill, over some words. */
export const skillTally = (p: Progress, words: readonly VocabEntry[], skill: Skill): Tally =>
  words.reduce((t, w) => {
    const item = itemOf(p, w.id, skill);
    return item ? add(t, item) : t;
  }, none());

/** A lesson's answers and how many of its words have been practised. */
export function lessonTally(p: Progress, lesson: Lesson): Tally & { practised: number } {
  const tallies = lesson.words.map((w) => wordTally(p, w.id));
  return {
    answered: tallies.reduce((n, t) => n + t.answered, 0),
    correct: tallies.reduce((n, t) => n + t.correct, 0),
    practised: tallies.filter((t) => t.answered > 0).length,
  };
}

/** All the practice: answers, the right ones, time and days practised. */
export function totals(p: Progress): Tally & { ms: number; days: number } {
  const days = Object.values(p.days);
  return {
    answered: days.reduce((n, d) => n + d.answered, 0),
    correct: days.reduce((n, d) => n + d.correct, 0),
    ms: days.reduce((n, d) => n + d.ms, 0),
    days: days.filter((d) => d.answered > 0 || d.ms > 0).length,
  };
}
