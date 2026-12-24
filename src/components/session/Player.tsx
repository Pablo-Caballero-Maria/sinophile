/**
 * Runs a practice session: an endless series of exercises of the mode chosen on the practice
 * screen, each drawn at random (lib/exercises/generate.ts). It renders the current exercise,
 * records every answer (with the time it took), shows the feedback and, when the learner ends the
 * session, the summary. The flashcards of "modo infinito" aren't graded: they just go on, and
 * leaving has no summary.
 */
import { Icon } from "@/components/ui/icons";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import type { SessionContent } from "@/lib/data/content";
import { VOCAB, wordsOfLessons } from "@/lib/data/vocab";
import type { PracticeConfig } from "@/lib/exercises/config";
import { nextExercise, sessionKinds } from "@/lib/exercises/generate";
import { poolOf, type GenContext } from "@/lib/exercises/pool";
import { accuracy, initialSession, sessionReducer } from "@/lib/exercises/session";
import type { AnswerResult, Exercise } from "@/lib/exercises/types";
import { addPracticeTime, answer } from "@/lib/progress/store";
import { secureRandom } from "@/lib/random";
import { useSettings } from "@/lib/settings/store";
import { playSound } from "@/lib/sound";
import { speechInputSupported } from "@/lib/speech";
import { navigate } from "@/router";
import { ExerciseView } from "../exercises";
import { ButtonLink, EmptyState } from "@/components/ui/UI";
import { FeedbackBar } from "./Feedback";
import { SessionSummary } from "./Summary";

/** Longer than this between two answers is a break, not practice: the time counted stops there. */
export const MAX_ANSWER_MS = 3 * 60_000;

/** The practice screen with the session's lessons, to change them or the mode. */
const setupHrefFor = ({ lessons }: Pick<PracticeConfig, "lessons">) =>
  lessons.length ? `/practicar?l=${lessons.join(",")}` : "/practicar";

/** Where leaving the session goes: the lesson it practised, or the home page. */
const exitHrefFor = ({ lessons }: Pick<PracticeConfig, "lessons">) =>
  lessons.length === 1 ? `/leccion?id=${lessons[0]}` : "/";

export function SessionRunner({
  config,
  content,
  onRestart,
}: {
  config: PracticeConfig;
  content: SessionContent;
  onRestart: () => void;
}) {
  const settings = useSettings();
  // Fixed for the whole session: changing a setting mid-session doesn't reshuffle it.
  const [{ kinds, pool, ctx, silent }] = useState(() => {
    const words = wordsOfLessons(config.lessons);
    const env = { silent: settings.silentMode, speechInput: speechInputSupported() };
    const ctx: GenContext = {
      vocab: VOCAB,
      sentences: content.sentences,
      showPinyin: settings.showPinyin,
      random: secureRandom,
      recent: new Set(),
    };
    return {
      kinds: sessionKinds(config, env),
      pool: poolOf(words, content, config.lessons),
      ctx,
      silent: env.silent,
    };
  });
  const draw = useCallback(
    (after?: Exercise) => nextExercise(kinds, pool, { ...ctx, recent: new Set(after?.items) }),
    [ctx, kinds, pool],
  );
  const [state, dispatch] = useReducer(sessionReducer, undefined, () => initialSession(draw()));
  const exercise = state.current;
  const exitHref = exitHrefFor(config);

  /** The time since the last answer (or the start), up to MAX_ANSWER_MS: what the next answer took. */
  const lastAnswerAt = useRef(state.startedAt);
  const elapsed = useCallback(() => {
    const now = Date.now();
    const ms = Math.min(MAX_ANSWER_MS, now - lastAnswerAt.current);
    lastAnswerAt.current = now;
    return ms;
  }, []);

  const onAnswer = useCallback(
    (result: AnswerResult) => {
      if (!exercise || state.phase !== "answer") return;
      const ms = elapsed();
      const answers = exercise.wordIds.map((wordId) => ({
        wordId,
        correct: result.perWord?.[wordId] ?? result.correct,
      }));
      answer(answers, exercise.skill, ms);
      playSound(result.correct ? "correct" : "wrong");
      dispatch({ type: "answer", result });
    },
    [elapsed, exercise, state.phase],
  );

  const onPractice = useCallback(() => {
    if (state.phase !== "answer") return;
    addPracticeTime(elapsed());
    dispatch({ type: "practiced", exercise: draw(exercise ?? undefined) });
  }, [draw, elapsed, exercise, state.phase]);

  const onNext = useCallback(
    () => dispatch({ type: "next", exercise: draw(exercise ?? undefined) }),
    [draw, exercise],
  );

  // Without graded answers (none yet, or flashcards) there is nothing to sum up.
  const ungraded = state.answered === 0;
  const finish = useCallback(
    () => (ungraded ? navigate(exitHref) : dispatch({ type: "finish" })),
    [exitHref, ungraded],
  );

  // Every new exercise starts at the top of the page.
  useLayoutEffect(() => {
    if (window.scrollY) window.scrollTo(0, 0);
  }, [exercise]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finish]);

  if (state.phase === "done" && ungraded)
    return (
      <div className="mx-auto max-w-2xl px-4 pt-16">
        <EmptyState icon="🧩" title="Nada que practicar con esta selección">
          {pool.words.length === 0
            ? "No hay palabras en esta selección."
            : "Estas lecciones todavía no tienen frases. Prueba con las palabras o con más lecciones."}
        </EmptyState>
        <ButtonLink href={setupHrefFor(config)} full>
          Volver
        </ButtonLink>
      </div>
    );

  if (state.phase === "done")
    return (
      <SessionSummary
        state={state}
        exitHref={exitHref}
        setupHref={setupHrefFor(config)}
        onRestart={onRestart}
      />
    );

  const score = accuracy(state);
  return (
    <div className="min-h-dvh">
      <header data-bar className="sticky top-0 z-30 bg-bg/95 pt-safe-top">
        <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-4">
          {/* Nothing is lost by ending: what was answered is already saved, and the summary shows it. */}
          <button
            type="button"
            data-press
            onClick={finish}
            aria-label={ungraded ? "Salir" : undefined}
            title={ungraded ? undefined : "Terminar y ver el resumen"}
            className="flex items-center gap-1 rounded-xl p-1 font-bold text-muted hover:bg-surface-2"
          >
            <Icon name="x" size={28} />
            {!ungraded && <span className="text-sm">Terminar</span>}
          </button>
          <p className="flex-1 text-sm font-semibold text-muted" aria-live="polite">
            {state.practiced > 0
              ? `${state.practiced} ${state.practiced === 1 ? "tarjeta" : "tarjetas"}`
              : ungraded
                ? "Practica todo lo que quieras"
                : `${state.answered} ${state.answered === 1 ? "respuesta" : "respuestas"} · ${score} % de aciertos`}
          </p>
          {silent && (
            <Icon name="volume-x" size={22} label="Modo silencioso" className="shrink-0 text-muted" />
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pt-4 pb-48">
        {exercise && (
          <ExerciseView
            key={exercise.key}
            exercise={exercise}
            answered={state.phase === "feedback"}
            onAnswer={onAnswer}
            onSkip={onNext}
            onPractice={onPractice}
          />
        )}
      </main>

      {state.phase === "feedback" && state.last && <FeedbackBar result={state.last} onContinue={onNext} />}
    </div>
  );
}
