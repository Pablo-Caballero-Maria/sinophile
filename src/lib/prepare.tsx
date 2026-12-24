/**
 * Everything that can be ready before it's asked for (client.tsx). First the data, then what is made
 * from it, and at last the screens themselves: each one is drawn once out of sight, so that when it's
 * opened the browser has already compiled its code, found the fonts of its characters and measured them.
 */
import { render, type ComponentChild } from "preact";
import { ExerciseView } from "@/components/exercises";
import { FeedbackBar } from "@/components/session/Feedback";
import { HskList } from "@/components/home/HskList";
import DictionaryPage, { prepareAllWords } from "@/pages/Dictionary";
import HomePage from "@/pages/Home";
import LessonPage from "@/pages/Lesson";
import PracticePage from "@/pages/Practice";
import ProgressPage from "@/pages/Progress";
import SettingsPage from "@/pages/Settings";
import WordPage from "@/pages/Word";
import { startAhead } from "./ahead";
import { exercisesPack, phrasesPack, readySessionContent, wordsPack } from "./data/content";
import { searchDictionary, warmUpDictionary } from "./data/dictionary";
import { LESSONS, VOCAB } from "./data/vocab";
import { sessionKinds } from "./exercises/generate";
import type { ExerciseKind } from "./exercises/kinds";
import { poolOf, type GenContext } from "./exercises/pool";
import { whenIdle } from "./idle";
import { secureRandom } from "./random";
import { warmUpSound } from "./sound";
import { loadPinyin, warmUpVoices } from "./speech";
import { strokesPack } from "./strokes";

/** Draws something, measures it and takes it away, all before the browser can paint it. */
function rehearse(what: ComponentChild): void {
  const box = document.createElement("div");
  box.inert = true;
  box.style.cssText = "position:fixed;inset:0;overflow:hidden;visibility:hidden;contain:strict";
  document.body.append(box);
  try {
    render(what, box);
    void box.firstElementChild?.getBoundingClientRect();
  } finally {
    render(null, box);
    box.remove();
  }
}

function* pages(): Generator<() => void> {
  const params = (query: string) => new URLSearchParams(query);
  const lesson = LESSONS.at(-1);
  if (!lesson) return;
  yield () => rehearse(<LessonPage params={params(`id=${lesson.id}`)} />);
  yield () => rehearse(<DictionaryPage params={params("")} />);
  yield () => rehearse(<DictionaryPage params={params("q=hao")} />);
  yield () => rehearse(<WordPage params={params(`id=${lesson.words[0]!.id}`)} />);
  yield () => rehearse(<PracticePage params={params("")} />);
  yield () => rehearse(<HomePage params={params("")} />);
  yield () => rehearse(<SettingsPage />);
  yield () => rehearse(<ProgressPage />);
  yield () => rehearse(<HskList />);
}

/** One exercise of each kind, asked and answered. */
function* exercises(): Generator<() => void> {
  const content = readySessionContent(true);
  if (!content) return;
  const pool = poolOf(VOCAB, content, []);
  const ctx: GenContext = {
    vocab: VOCAB,
    sentences: content.sentences,
    showPinyin: true,
    random: secureRandom,
    recent: new Set(),
  };
  const nothing = () => {};
  const env = { silent: false, speechInput: true };
  const kinds = new Set<ExerciseKind>(
    (["clase", "infinito"] as const).flatMap((mode) =>
      sessionKinds({ mode, contents: ["words", "sentences"] }, env).flat(),
    ),
  );
  for (const kind of kinds)
    yield () => {
      const exercise = kind.build(pool, ctx);
      if (!exercise) return;
      for (const answered of [false, true])
        rehearse(
          <ExerciseView
            exercise={exercise}
            answered={answered}
            onAnswer={nothing}
            onSkip={nothing}
            onPractice={nothing}
          />,
        );
    };
  for (const correct of [true, false])
    yield () => rehearse(<FeedbackBar result={{ correct, solution: "你好" }} onContinue={nothing} />);
}

export async function prepareEverything(): Promise<void> {
  const data = [wordsPack, exercisesPack, phrasesPack, strokesPack].map((pack) => pack.load());
  warmUpDictionary();
  warmUpVoices();
  warmUpSound();
  await Promise.allSettled(data);
  await whenIdle([
    prepareAllWords,
    () => readySessionContent(false),
    () => readySessionContent(true),
    () => searchDictionary("hao"),
    loadPinyin,
  ]);
  startAhead();
  await whenIdle(pages());
  await whenIdle(exercises());
}
