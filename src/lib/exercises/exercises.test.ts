import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readDataDir } from "../../../scripts/data-files";
import { sanitizeAllExercises, sanitizeAllPhrases, sanitizeLessons } from "../data/validate";
import { emptyProgress, recordAnswer } from "../progress/model";
import { seededRandom } from "../text";
import {
  buildSession,
  drillFor,
  meaningChoice,
  nextInfinite,
  nextInfiniteExercise,
  reverseChoice,
  type GenContext,
  cardFronts,
} from "./generate";
import { checkChoice, checkTiles, checkTyping } from "./check";
import { phraseDictation, phraseMeaning, phraseReverse, phrasesInScope } from "./phrases";
import { accuracy, initialSession, PRACTICE_XP, sessionReducer, examGrade } from "./session";
import { reviewable } from "./silent";
import { CARD_FRONTS, type CardFront, type Exercise, type SessionMode } from "./types";

const raw = readDataDir(fileURLToPath(new URL("../../../data", import.meta.url)));
const vocab = sanitizeLessons({
  lessons: raw.lessons.map(({ folder, vocab }) => ({ folder, vocab })),
  ignored: raw.ignored,
});
const exercises = sanitizeAllExercises(
  Object.fromEntries(raw.lessons.map((l) => [l.folder, l.exercises])),
  vocab.lessons,
);
const realPhrases = sanitizeAllPhrases(
  Object.fromEntries(raw.lessons.map((l) => [l.folder, l.phrases])),
  vocab.lessons,
).phrases;
const ctx = (seed = 1, progress = emptyProgress()): GenContext => ({
  vocab: vocab.entries,
  sets: exercises.file.words,
  phrases: realPhrases,
  progress,
  showPinyin: true,
  speaking: true,
  silent: false,
  sessionLength: 15,
  random: seededRandom(seed),
  today: "2026-11-03",
});

/** Structural sanity of an exercise. */
function assertValid(ex: Exercise) {
  expect(ex.wordIds.length).toBeGreaterThan(0);
  expect(ex.instruction).toBeTruthy();
  if (ex.type === "choice") {
    expect(ex.options.length).toBeGreaterThanOrEqual(2);
    expect(ex.options.map((o) => o.id)).toContain(ex.answerId);
    expect(new Set(ex.options.map((o) => o.display.text)).size).toBe(ex.options.length);
  }
  if (ex.type === "tiles") {
    // the solution must be buildable from the tiles (backtracking: 西班牙 vs 西班牙语)
    const buildable = (rest: string, tiles: string[]): boolean =>
      rest === "" ||
      tiles.some(
        (t, i) =>
          rest.startsWith(t) &&
          buildable(
            rest.slice(t.length),
            tiles.filter((_, j) => j !== i),
          ),
      );
    if (ex.lang === "zh")
      expect(buildable(ex.answers[0], ex.tiles), `${ex.solution} from ${ex.tiles}`).toBe(true);
  }
  if (ex.type === "match") expect(ex.pairs.length).toBeGreaterThanOrEqual(3);
}

describe("session generation", () => {
  const modes: SessionMode[] = [
    "leccion",
    "repaso",
    "examen",
    "escritura",
    "tarjetas",
    "escucha",
    "pronunciacion",
    "tonos",
    "frases",
    "infinito",
  ];
  it.each(modes)("builds a valid %s session", (mode) => {
    // a bit of history so review mode has due items
    let progress = emptyProgress();
    for (const w of vocab.entries.slice(0, 8))
      progress = recordAnswer(progress, w.id, "meaning", true, 10, "2026-11-01");
    for (let seed = 1; seed <= 20; seed++) {
      const list = buildSession({ mode, lessons: [], words: [] }, vocab.entries, ctx(seed, progress));
      expect(list.length, mode).toBeGreaterThan(0);
      list.forEach(assertValid);
    }
  });

  it("introduces unseen words in a first lesson", () => {
    const list = buildSession({ mode: "leccion", lessons: [], words: [] }, vocab.entries, ctx());
    expect(list[0].type).toBe("intro");
    expect(list.length).toBeGreaterThanOrEqual(12);
    expect(list.length).toBeLessThanOrEqual(18);
  });

  it("infinite mode keeps producing exercises", () => {
    const c = ctx(7);
    for (let i = 0; i < 100; i++) assertValid(nextInfinite(vocab.entries, c));
  });

  it("never offers a word with a shared meaning as a wrong option (孩子/子女, 男孩/男孩子, 星期/周, 日/号)", () => {
    const byId = new Map(vocab.entries.map((w) => [w.id, w]));
    const pairs = [
      ["haizi", "zinv"],
      ["zinv", "haizi"],
      ["nanhaizi", "nanhaizi-informal"],
      ["zhongwen", "zhongguoren"],
      ["xibanyayu", "xibanyaren"],
      ["xibanyaren", "xibanyayu"],
    ];
    pairs.push(
      ["xingqi", "zhou"],
      ["zhou", "xingqi"],
      ["ri", "hao"],
      ["hao", "ri"],
      ["shenme", "na-cual"],
      ["na-cual", "shenme"],
    );
    for (const [id, other] of pairs) {
      for (let seed = 1; seed <= 60; seed++) {
        for (const ex of [meaningChoice(byId.get(id)!, ctx(seed)), reverseChoice(byId.get(id)!, ctx(seed))]) {
          if (ex.type === "choice")
            expect(
              ex.options.map((o) => o.id),
              `${id} (seed ${seed})`,
            ).not.toContain(other);
        }
      }
    }
  });
});

describe("silent mode", () => {
  const modes: SessionMode[] = [
    "leccion",
    "repaso",
    "examen",
    "escritura",
    "tarjetas",
    "tonos",
    "frases",
    "infinito",
  ];
  const words = vocab.entries.slice(0, 8);
  let history = emptyProgress();
  for (const w of words)
    for (const skill of ["meaning", "listening", "speaking"] as const)
      history = recordAnswer(history, w.id, skill, true, 10, "2026-11-01");
  const silentCtx = (seed: number): GenContext => ({ ...ctx(seed, history), speaking: false, silent: true });

  const needsSound = (ex: Exercise) =>
    ex.type === "speak" ||
    (ex.type === "flashcard" && ex.front === "audio") ||
    ((ex.type === "choice" || ex.type === "tiles" || ex.type === "typing") && ex.prompt.kind === "audio");

  it("the check above does detect sound exercises in normal sessions", () => {
    const list = buildSession({ mode: "escucha", lessons: [], words: [] }, vocab.entries, ctx(1, history));
    expect(list.length).toBeGreaterThan(0);
    expect(list.every(needsSound)).toBe(true);
  });

  it.each(modes)("builds a %s session with nothing that needs sound", (mode) => {
    for (let seed = 1; seed <= 20; seed++) {
      const list = buildSession({ mode, lessons: [], words: [] }, vocab.entries, silentCtx(seed));
      expect(list.length, mode).toBeGreaterThan(0);
      list.forEach(assertValid);
      expect(list.filter(needsSound), mode).toEqual([]);
    }
  });

  it("flashcards asked to start with the sound start with any other face", () => {
    const list = buildSession(
      { mode: "tarjetas", lessons: [], words: [], front: "audio" },
      vocab.entries,
      silentCtx(3),
    );
    expect(list.length).toBeGreaterThan(0);
    expect(list.some((ex) => ex.type === "flashcard" && ex.front === "audio")).toBe(false);
  });

  it("has nothing to offer in the modes made of sound", () => {
    for (const mode of ["escucha", "pronunciacion"] as const)
      expect(buildSession({ mode, lessons: [], words: [] }, vocab.entries, silentCtx(1))).toEqual([]);
  });

  it("keeps the exam at the requested number of questions", () => {
    expect(
      buildSession({ mode: "examen", lessons: [], words: [], count: 20 }, vocab.entries, silentCtx(1)),
    ).toHaveLength(20);
  });

  it("keeps sentence sessions made only of sentences", () => {
    const list = buildSession({ mode: "frases", lessons: [], words: [] }, vocab.entries, silentCtx(1));
    expect(list.every((ex) => ex.skill === "sentences")).toBe(true);
  });

  it("infinite mode never asks for sound", () => {
    const c = silentCtx(7);
    for (let i = 0; i < 300; i++) expect(needsSound(nextInfinite(vocab.entries, c))).toBe(false);
  });

  it("reviews leave the listening and speaking items for later", () => {
    const list = buildSession({ mode: "repaso", lessons: [], words: [] }, words, silentCtx(1));
    expect(new Set(list.map((ex) => ex.skill))).toEqual(new Set(["meaning"]));
    const due = [
      { skill: "listening" as const },
      { skill: "speaking" as const },
      { skill: "meaning" as const },
      { skill: "pinyin" as const },
    ];
    expect(reviewable(due, false)).toEqual(due);
    expect(reviewable(due, true).map((d) => d.skill)).toEqual(["meaning", "pinyin"]);
  });
});

describe("writing exercises", () => {
  const styles = (list: Exercise[]) => list.map((ex) => (ex.type === "write" ? ex.style : ex.type));
  const session = (style: "guiado" | "libre" | "mixto", seed = 1) =>
    buildSession({ mode: "escritura", style, lessons: [], words: [] }, vocab.entries, ctx(seed));

  it("uses the chosen style", () => {
    expect(new Set(styles(session("guiado")))).toEqual(new Set(["guided"]));
    expect(new Set(styles(session("libre")))).toEqual(new Set(["free"]));
    expect(styles(session("mixto")).slice(0, 2)).toEqual(["guided", "free"]);
  });

  it("free drawing doesn't repeat the same words every session, as it never changes their strength", () => {
    const wordsOf = (list: Exercise[]) => list.map((ex) => ex.wordIds[0]).join();
    expect(wordsOf(session("libre", 1))).not.toBe(wordsOf(session("libre", 2)));
  });

  it("corrects only the writing of exams", () => {
    const exam = buildSession(
      { mode: "examen", withWriting: true, count: 40, lessons: [], words: [] },
      vocab.entries,
      ctx(),
    );
    expect(styles(exam)).toContain("graded");
    expect(styles(exam)).not.toContain("free");
  });

  it("spaced repetition always gets a result, so it never uses free drawing", () => {
    let progress = emptyProgress();
    const [word] = vocab.entries;
    for (const day of ["2026-11-01", "2026-11-03", "2026-11-08", "2026-11-20", "2026-12-20"])
      progress = recordAnswer(progress, word.id, "writing", true, 10, day);
    expect(styles([drillFor(word, "writing", ctx(1, progress))])).toEqual(["guided"]);
  });
});

describe("answer checking", () => {
  const c = ctx(3);
  const all = vocab.entries.flatMap((w) =>
    buildSession({ mode: "frases", lessons: [], words: [w.id] }, [w], c),
  );

  it("accepts the solution of every tiles exercise", () => {
    for (const ex of all) {
      if (ex.type !== "tiles") continue;
      const tokens = ex.lang === "zh" ? [ex.solution] : ex.solution.split(" ");
      expect(checkTiles(ex, tokens).correct, ex.solution).toBe(true);
      expect(checkTiles(ex, ex.lang === "zh" ? [ex.solution.slice(1)] : tokens.slice(0, -1)).correct).toBe(
        false,
      );
    }
  });

  it("accepts the alternative word orders listed in exercises.json (es-zh)", () => {
    const withAlternatives = all.filter((e) => e.type === "tiles" && e.lang === "zh" && e.answers.length > 1);
    expect(withAlternatives.length).toBeGreaterThan(0);
    for (const ex of withAlternatives) {
      if (ex.type !== "tiles") continue;
      for (const alternative of ex.answers.slice(1))
        expect(checkTiles(ex, [alternative]).correct, alternative).toBe(true);
    }
  });

  it("checks typed pinyin and Spanish leniently", () => {
    const [w] = vocab.entries.filter((v) => v.id === "laoshi");
    const pin = buildSession({ mode: "tonos", lessons: [], words: [] }, [w], c).find(
      (e) => e.type === "typing",
    );
    const typing: Extract<Exercise, { type: "typing" }> =
      pin?.type === "typing"
        ? pin
        : {
            key: "k",
            skill: "pinyin",
            wordIds: [w.id],
            instruction: "x",
            type: "typing",
            prompt: { kind: "text", text: "" },
            mode: "pinyin",
            answers: [w.pinyin],
            solution: w.pinyin,
          };
    expect(checkTyping(typing, "lao3 shi1").correct).toBe(true);
    const wrongTone = checkTyping(typing, "lao2shi1");
    expect(wrongTone.correct).toBe(false);
    expect(wrongTone.note).toMatch(/tonos/);
    const es: typeof typing = {
      ...typing,
      mode: "es",
      answers: ["compañero de clase"],
      solution: "compañero de clase",
    };
    expect(checkTyping(es, "el compañero de clase").correct).toBe(true);
    expect(checkTyping(es, "companero de clase").correct).toBe(true);
    expect(checkTyping(es, "compañro de clase").correct).toBe(true);
    expect(checkTyping(es, "amigo").correct).toBe(false);
  });

  it("checks choices", () => {
    const ex = all.find((e) => e.type === "choice");
    if (ex?.type !== "choice") throw new Error("no choice exercise");
    expect(checkChoice(ex, ex.answerId).correct).toBe(true);
    expect(checkChoice(ex, ex.options.find((o) => o.id !== ex.answerId)!.id).correct).toBe(false);
  });
});

describe("session state machine", () => {
  const list = buildSession({ mode: "tonos", lessons: [], words: [] }, vocab.entries, ctx(5));

  it("re-queues a wrong answer once in learning modes and awards XP", () => {
    let s = initialSession("leccion", list.slice(0, 2));
    s = sessionReducer(s, { type: "answer", result: { correct: false } });
    expect(s.queue).toHaveLength(3);
    s = sessionReducer(s, { type: "next" });
    s = sessionReducer(s, { type: "answer", result: { correct: true } });
    expect(s.xp).toBe(10);
    s = sessionReducer(s, { type: "next" });
    s = sessionReducer(s, { type: "answer", result: { correct: true } }); // retry
    expect(s.xp).toBe(15);
    s = sessionReducer(s, { type: "next" });
    expect(s.phase).toBe("done");
  });

  it("ungraded practice earns flat XP and moves on without counting as an answer", () => {
    let s = initialSession("escritura", list.slice(0, 2));
    s = sessionReducer(s, { type: "practice" });
    expect(s).toMatchObject({
      index: 1,
      phase: "answer",
      practiced: 1,
      answered: 0,
      correct: 0,
      combo: 0,
      xp: PRACTICE_XP,
      log: [],
    });
    s = sessionReducer(s, { type: "practice" });
    expect(s).toMatchObject({ phase: "done", practiced: 2, xp: 2 * PRACTICE_XP });
    expect(sessionReducer(s, { type: "practice" })).toBe(s); // already finished
    expect(accuracy(s)).toBe(100); // no graded answers: the summary shows no accuracy
  });

  it("ends infinite mode after three mistakes", () => {
    let s = initialSession("infinito", [list[0]]);
    for (let i = 0; i < 3; i++) {
      s = sessionReducer(s, { type: "answer", result: { correct: false } });
      s = sessionReducer(s, { type: "next", more: list[i + 1] ?? list[0] });
    }
    expect(s.phase).toBe("done");
    expect(s.lives).toBe(0);
  });

  it("grades exams on the Spanish 0-10 scale without feedback", () => {
    let s = initialSession("examen", list.slice(0, 4));
    for (const ok of [true, true, true, false])
      s = sessionReducer(s, { type: "answer", result: { correct: ok } });
    expect(s.phase).toBe("done");
    expect(examGrade(s)).toBe(7.5);
  });
});

describe("flashcards", () => {
  const cards = (front?: CardFront, seed = 1) =>
    buildSession({ mode: "tarjetas", lessons: [], words: [], front }, vocab.entries, ctx(seed)).filter(
      (ex) => ex.type === "flashcard",
    );

  it.each(["es", "hanzi", "pinyin", "audio"] as const)("can all start with the %s face", (front) => {
    const list = cards(front);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((ex) => ex.front === front)).toBe(true);
  });

  it("train the skill of their face: hearing is listening, pinyin is pinyin", () => {
    expect(cards("audio")[0]!.skill).toBe("listening");
    expect(cards("pinyin")[0]!.skill).toBe("pinyin");
    expect(cards("es")[0]!.skill).toBe("meaning");
    expect(cards("hanzi")[0]!.instruction).toBe("¿Cómo se lee y qué significa?");
  });

  it("mix every face when none is chosen", () => {
    const fronts = new Set([1, 2, 3, 4, 5].flatMap((seed) => cards(undefined, seed).map((ex) => ex.front)));
    expect(fronts).toEqual(new Set(CARD_FRONTS));
    expect(cardFronts(true)).toEqual(["es", "hanzi", "pinyin"]);
  });
});

describe("phrase sessions (phrases.ts)", () => {
  const phraseParams = (mode: SessionMode, extra = {}) => ({
    mode,
    lessons: [],
    words: [],
    phrases: true,
    ...extra,
  });
  const sound = (ex: Exercise) =>
    (ex.type === "phrasecard" && ex.front === "audio") ||
    ((ex.type === "choice" || ex.type === "tiles") && ex.prompt.kind === "audio");

  it("has phrases to work with", () => {
    expect(realPhrases.length).toBeGreaterThan(100);
  });

  it("builds phrase flashcards, weakest words first, crediting every word of the phrase", () => {
    let progress = emptyProgress();
    const strong = realPhrases[0]!;
    for (const id of strong.words) progress = recordAnswer(progress, id, "meaning", true, 10, "2026-11-01");
    const list = buildSession(phraseParams("tarjetas", { count: 30 }), vocab.entries, ctx(1, progress));
    expect(list).toHaveLength(30);
    for (const ex of list) {
      expect(ex.type).toBe("phrasecard");
      if (ex.type === "phrasecard") expect(ex.wordIds).toEqual(ex.phrase.words);
    }
    expect(list.some((ex) => ex.type === "phrasecard" && ex.phrase === strong)).toBe(false);
  });

  it("starts the cards on the face asked for, except the sound one in silent mode", () => {
    const pinyin = buildSession(phraseParams("tarjetas", { front: "pinyin" }), vocab.entries, ctx(2));
    expect(pinyin.every((ex) => ex.type === "phrasecard" && ex.front === "pinyin")).toBe(true);
    const silent = { ...ctx(2), silent: true };
    const audio = buildSession(phraseParams("tarjetas", { front: "audio" }), vocab.entries, silent);
    expect(audio.length).toBeGreaterThan(0);
    expect(audio.some(sound)).toBe(false);
  });

  it("mixes graded phrase exercises into the infinite mode (no sound in silent mode)", () => {
    const isPhrase = (ex: Exercise) => ex.key.startsWith("phrase-");
    for (const silent of [false, true]) {
      const c = { ...ctx(5), silent };
      const params = { mode: "infinito" as const, lessons: [], words: [] };
      expect(buildSession(params, vocab.entries, c)).toHaveLength(1);
      const list = Array.from({ length: 400 }, () => nextInfiniteExercise(params, vocab.entries, c));
      list.forEach(assertValid);
      const phrases = list.filter(isPhrase);
      // About a quarter are of phrases, every kind of them, each crediting all its words.
      expect(phrases.length).toBeGreaterThan(60);
      expect(phrases.length).toBeLessThan(140);
      expect(phrases.some((ex) => ex.wordIds.length > 1)).toBe(true);
      expect(phrases.some((ex) => ex.type === "phrasecard")).toBe(false);
      const kinds = new Set(phrases.map((ex) => ex.key.replace(/-\d+$/, "")));
      expect(kinds.size, [...kinds].join()).toBe(silent ? 2 : 4);
      if (silent) expect(list.filter(sound)).toEqual([]);
    }
  });

  it("keeps the infinite mode to the phrases of the chosen lessons, and to words when there are none", () => {
    const params = { mode: "infinito" as const, lessons: ["2"], words: [] };
    const c = ctx(9);
    const words = vocab.entries.filter((w) => w.lesson === "2");
    for (let i = 0; i < 100; i++) {
      const ex = nextInfiniteExercise(params, words, c);
      if (ex.key.startsWith("phrase-")) {
        const phrase = realPhrases.find((p) => p.words.join() === ex.wordIds.join());
        expect(phrase?.lesson).toBe("2");
      }
    }
    const without = { ...ctx(9), phrases: [] };
    for (let i = 0; i < 50; i++)
      expect(nextInfiniteExercise(params, words, without).key).not.toMatch(/^phrase-/);
  });

  it("offers wrong options in the language of the right one, with other meanings", () => {
    const english = realPhrases.find((p) => p.lang === "en")!;
    const spanish = realPhrases.find((p) => p.lang === "es")!;
    for (let seed = 1; seed <= 20; seed++) {
      for (const phrase of [english, spanish]) {
        const ex = phraseMeaning(phrase, ctx(seed))!;
        expect(ex.type).toBe("choice");
        if (ex.type !== "choice") continue;
        const texts = ex.options.map((o) => o.display.text);
        expect(new Set(texts).size).toBe(4);
        const sameLang = (text: string) =>
          realPhrases.some((p) => p.translation === text && p.lang === phrase.lang);
        expect(texts.every(sameLang)).toBe(true);
        expect(ex.instruction).toBe(phrase.lang === "en" ? "¿Qué significa? (en inglés)" : "¿Qué significa?");
        expect(checkChoice(ex, "ok").correct).toBe(true);
      }
      const reverse = phraseReverse(spanish, ctx(seed))!;
      if (reverse.type === "choice")
        expect(reverse.options.map((o) => o.display.text)).toContain(spanish.zh.join(""));
    }
  });

  it("dictates a phrase with its words and two others", () => {
    const phrase = realPhrases.find((p) => p.words.length >= 3)!;
    const ex = phraseDictation(phrase, ctx(1));
    assertValid(ex);
    if (ex.type === "tiles")
      expect(ex.tiles).toHaveLength(phrase.zh.filter((t) => !/^[，。！？、：；“”‘’…]$/.test(t)).length + 2);
  });

  it("works with the phrases of the chosen lessons or words, and says when there are none", () => {
    const lesson2 = phrasesInScope({ lessons: ["2"], words: [] }, realPhrases);
    expect(lesson2.length).toBeGreaterThan(0);
    expect(lesson2.every((p) => p.lesson === "2")).toBe(true);
    const withWo = phrasesInScope({ lessons: [], words: ["wo"] }, realPhrases);
    expect(withWo.length).toBeGreaterThan(0);
    expect(withWo.every((p) => p.words.includes("wo"))).toBe(true);
    expect(buildSession(phraseParams("tarjetas"), vocab.entries, { ...ctx(1), phrases: [] })).toEqual([]);
  });

  it("only flashcards take the phrases flag", () => {
    for (const mode of ["tonos", "infinito"] as const) {
      const list = buildSession(phraseParams(mode), vocab.entries, ctx(1));
      expect(list.length).toBeGreaterThan(0);
      expect(list.some((ex) => ex.type === "phrasecard")).toBe(false);
    }
  });
});
