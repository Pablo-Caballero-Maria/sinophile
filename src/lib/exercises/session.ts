/**
 * The practice session's state machine (pure; the player component performs the side effects).
 *
 * There is one kind of session: infinite, with no lives. Each exercise is answered → its
 * feedback shows → the next one comes, until the learner ends the session (or no exercise can be
 * made). Ungraded exercises (drawing from memory without correction) skip the feedback: they
 * count as practised, never for or against the accuracy.
 */
import type { AnswerResult, Exercise } from "./types";

export interface LogEntry {
  exercise: Exercise;
  result: AnswerResult;
}

export interface SessionState {
  current: Exercise | null;
  phase: "answer" | "feedback" | "done";
  last: AnswerResult | null;
  /** Graded answers, and how many were right. */
  answered: number;
  correct: number;
  /** Ungraded exercises finished (not part of answered/correct). */
  practiced: number;
  log: LogEntry[];
  startedAt: number;
}

export type SessionAction =
  /** The current exercise was answered. */
  | { type: "answer"; result: AnswerResult }
  /** On to `exercise` (null: there is nothing else to practise), after the feedback or a skip. */
  | { type: "next"; exercise: Exercise | null }
  /** An ungraded exercise was finished: on to `exercise`. */
  | { type: "practiced"; exercise: Exercise | null }
  /** The learner ends the session. */
  | { type: "finish" };

export const initialSession = (first: Exercise | null, now = Date.now()): SessionState => ({
  current: first,
  phase: first ? "answer" : "done",
  last: null,
  answered: 0,
  correct: 0,
  practiced: 0,
  log: [],
  startedAt: now,
});

const advance = (s: SessionState, exercise: Exercise | null): SessionState =>
  exercise ? { ...s, current: exercise, phase: "answer", last: null } : { ...s, phase: "done" };

export function sessionReducer(s: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case "answer": {
      if (!s.current || s.phase !== "answer") return s;
      const { correct } = action.result;
      return {
        ...s,
        phase: "feedback",
        last: action.result,
        answered: s.answered + 1,
        correct: s.correct + (correct ? 1 : 0),
        log: [...s.log, { exercise: s.current, result: action.result }],
      };
    }
    case "next":
      return s.phase === "done" ? s : advance(s, action.exercise);
    case "practiced":
      return s.phase !== "answer" ? s : advance({ ...s, practiced: s.practiced + 1 }, action.exercise);
    case "finish":
      return { ...s, phase: "done" };
  }
}

/** Accuracy 0-100 over graded answers (null before the first). */
export const accuracy = (s: Pick<SessionState, "answered" | "correct">): number | null =>
  s.answered ? Math.round((s.correct / s.answered) * 100) : null;

/** The exercises answered wrong, to go over at the end. */
export const mistakes = (s: SessionState): LogEntry[] => s.log.filter((entry) => !entry.result.correct);
