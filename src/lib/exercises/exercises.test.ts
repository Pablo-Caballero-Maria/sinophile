import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readDataDir } from "../../../scripts/data-files";
import { sanitizeAllExercises, sanitizeAllPhrases, sanitizeLessons } from "../data/validate";
import { seededRandom } from "../random";
import { sanitizeSettings } from "../settings/model";
import type { VocabEntry } from "../types";
import { checkChoice, checkTiles, checkTyping } from "./check";
import {
  CONTENTS,
  DEFAULT_PRACTICE,
  FACES,
  includes,
  METHODS,
  parsePracticeQuery,
  practiceQuery,
  sanitizePractice,
  unavailability,
  type Environment,
  type PracticeConfig,
} from "./config";
import { nextExercise, sessionKinds } from "./generate";
import { KIND_BY_ID, KINDS, type ExerciseKind } from "./kinds";
import { planPractice } from "./plan";
import { allSentences, buildPool, classSentences, drawItem, type GenContext, type Pool } from "./pool";
import { buildChinese, buildTranslation, chooseSentence } from "./sentences";
import { accuracy, initialSession, mistakes, sessionReducer } from "./session";
import type { Exercise, SentenceItem } from "./types";
import { chooseHanzi, chooseMeaning, typePinyin } from "./words";

const raw = readDataDir(fileURLToPath(new URL("../../../data", import.meta.url)));
const lessons = sanitizeLessons({
  lessons: raw.lessons.map(({ folder, vocab }) => ({ folder, vocab })),
  ignored: raw.ignored,
});
const vocab = lessons.entries;
const sets = sanitizeAllExercises(
  Object.fromEntries(raw.lessons.map((l) => [l.folder, l.exercises])),
  lessons.lessons,
).file.words;
const phrases = sanitizeAllPhrases(
  Object.fromEntries(raw.lessons.map((l) => [l.folder, l.phrases])),
  lessons.lessons,
).phrases;
const sentences = allSentences(sets, phrases, vocab);
const byId = new Map(vocab.map((w) => [w.id, w]));

const ctx = (seed = 1, recent: Iterable<string> = []): GenContext => ({
  vocab,
  sentences,
  showPinyin: true,
  random: seededRandom(seed),
  recent: new Set(recent),
});
const everything = (): Pool => buildPool(vocab, sentences, sets, { lessons: [], words: [] });
const ENV: Environment = { silent: false, speechInput: true };
const config = (patch: Partial<PracticeConfig> = {}): PracticeConfig => ({
  ...structuredClone(DEFAULT_PRACTICE),
  words: [],
  ...patch,
});

/** Structural sanity of an exercise. */
function assertValid(ex: Exercise) {
  expect(ex.wordIds.length).toBeGreaterThan(0);
  expect(ex.items.length).toBeGreaterThan(0);
  expect(ex.instruction).toBeTruthy();
  for (const id of ex.wordIds) expect(byId.has(id), id).toBe(true);
  if (ex.type === "choice") {
    expect(ex.options.length).toBeGreaterThanOrEqual(2);
    expect(ex.options.map((o) => o.id)).toContain(ex.answerId);
    expect(new Set(ex.options.map((o) => o.display.text)).size).toBe(ex.options.length);
  }
  if (ex.type === "tiles" && ex.lang === "zh") {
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
    expect(buildable(ex.answers[0]!, ex.tiles), `${ex.solution} from ${ex.tiles}`).toBe(true);
  }
  if (ex.type === "match") expect(ex.pairs.length).toBeGreaterThanOrEqual(3);
}

/** The exercise type each way of answering makes. */
const TYPE_OF_METHOD: Record<ExerciseKind["method"], Exercise["type"][]> = {
  choice: ["choice"],
  typing: ["typing"],
  tiles: ["tiles"],
  match: ["match"],
  card: ["flashcard", "phrasecard"],
  trace: ["write"],
  draw: ["write"],
  sketch: ["write"],
  speak: ["speak"],
};

/** What the exercise shows first, as a face. */
function shownFace(ex: Exercise): string {
  switch (ex.type) {
    case "flashcard":
    case "phrasecard":
      return { es: "meaning", hanzi: "hanzi", pinyin: "pinyin", audio: "sound" }[ex.front];
    case "match":
      return "hanzi";
    case "write":
      if (!ex.prompt) return "hanzi";
      return promptFace(ex.prompt);
    default:
      return promptFace(ex.prompt);
  }
}
const promptFace = (p: Extract<Exercise, { type: "choice" }>["prompt"]) =>
  ({ word: "hanzi", sentence: "hanzi", text: "meaning", pinyin: "pinyin", audio: "sound" })[p.kind];

describe("the catalogue of exercises", () => {
  it("has one kind per id and label, each with known faces and ways", () => {
    expect(new Set(KINDS.map((k) => k.id)).size).toBe(KINDS.length);
    expect(new Set(KINDS.map((k) => k.label)).size).toBe(KINDS.length);
    for (const kind of KINDS) {
      expect(CONTENTS).toContain(kind.content);
      expect(FACES).toContain(kind.prompt);
      for (const face of kind.answers) expect(FACES).toContain(face);
      expect([...METHODS, "speak"]).toContain(kind.method);
      expect(kind.method === "speak", kind.id).toBe(kind.answers.includes("sound"));
    }
  });

  it("asks a word for every face from every other face", () => {
    for (const prompt of FACES)
      for (const answer of FACES) {
        if (prompt === answer && prompt !== "sound") continue;
        expect(
          KINDS.some((k) => k.content === "words" && k.prompt === prompt && k.answers.includes(answer)),
          `${prompt} → ${answer}`,
        ).toBe(true);
      }
  });

  it("has the combinations that didn't exist and those of earlier versions", () => {
    for (const id of [
      "pinyin-hanzi",
      "sound-pinyin-typed",
      "sound-drawn",
      "meaning-spoken",
      "sound-repeated",
      "meaning-drawn",
      "sentence-translated",
      "sentence-pinyin-built",
      "sentence-read-aloud",
      "sentence-heard-meaning",
    ])
      expect(KIND_BY_ID.has(id), id).toBe(true);
  });

  it.each(KINDS.map((k) => [k.id, k] as const))(
    "builds valid exercises of %s from the whole course",
    (_, kind) => {
      for (let seed = 1; seed <= 15; seed++) {
        const ex = kind.build(everything(), ctx(seed));
        expect(ex, `seed ${seed}`).not.toBeNull();
        assertValid(ex!);
        expect(ex!.kind).toBe(kind.id);
        expect(TYPE_OF_METHOD[kind.method]).toContain(ex!.type);
        expect(shownFace(ex!)).toBe(kind.prompt);
        if (ex!.type === "write")
          expect(ex!.style).toBe({ trace: "guided", draw: "graded", sketch: "free" }[kind.method as "trace"]);
      }
    },
  );
});

describe("what the practice includes", () => {
  const kind = KIND_BY_ID.get("sound-pinyin-typed")!;

  it("takes a kind when its content, what it shows, what it asks and how are all chosen", () => {
    expect(includes(DEFAULT_PRACTICE, kind)).toBe(true);
    expect(includes({ ...DEFAULT_PRACTICE, contents: ["sentences"] }, kind)).toBe(false);
    expect(includes({ ...DEFAULT_PRACTICE, prompts: ["hanzi"] }, kind)).toBe(false);
    expect(includes({ ...DEFAULT_PRACTICE, answers: ["meaning"] }, kind)).toBe(false);
    expect(includes({ ...DEFAULT_PRACTICE, methods: ["choice"] }, kind)).toBe(false);
    expect(includes({ ...DEFAULT_PRACTICE, excluded: [kind.id] }, kind)).toBe(false);
  });

  it("takes a card when any face of its back is asked for, and speaking with the sound alone", () => {
    const card = KIND_BY_ID.get("hanzi-card")!;
    expect(includes({ ...DEFAULT_PRACTICE, answers: ["pinyin"] }, card)).toBe(true);
    const spoken = KIND_BY_ID.get("hanzi-spoken")!;
    expect(includes(DEFAULT_PRACTICE, spoken)).toBe(false); // pronunciation is off by default
    expect(includes({ ...DEFAULT_PRACTICE, answers: ["sound"], methods: [] }, spoken)).toBe(true);
  });

  it("leaves out the sound in silent mode, and speaking without a microphone", () => {
    for (const k of KINDS) {
      const sound = k.prompt === "sound" || k.answers.includes("sound");
      expect(unavailability(k, { silent: true, speechInput: true }) !== null).toBe(sound);
      expect(unavailability(k, { silent: false, speechInput: false }) !== null).toBe(k.method === "speak");
    }
    const kinds = sessionKinds(
      { ...DEFAULT_PRACTICE, answers: [...FACES] },
      { silent: true, speechInput: true },
    );
    expect(kinds.length).toBeGreaterThan(0);
    expect(kinds.some((k) => k.prompt === "sound" || k.answers.includes("sound"))).toBe(false);
  });
});

describe("the next exercise, at random", () => {
  it("draws every included kind about as often (no weighting)", () => {
    const kinds = ["hanzi-meaning", "sound-hanzi", "meaning-pinyin-typed"].map((id) => KIND_BY_ID.get(id)!);
    const pool = everything();
    const random = seededRandom(11);
    const counts = new Map<string, number>();
    for (let i = 0; i < 3000; i++) {
      const ex = nextExercise(kinds, pool, { ...ctx(), random });
      counts.set(ex!.kind, (counts.get(ex!.kind) ?? 0) + 1);
    }
    for (const kind of kinds) expect(Math.abs(counts.get(kind.id)! / 3000 - 1 / 3)).toBeLessThan(0.04);
  });

  it("draws the words uniformly too, whatever was practised before", () => {
    const words = vocab.slice(0, 4);
    const pool = buildPool(words, sentences, sets, { lessons: [], words: words.map((w) => w.id) });
    const kind = KIND_BY_ID.get("hanzi-card")!;
    const random = seededRandom(5);
    const counts = new Map<string, number>();
    for (let i = 0; i < 2000; i++) {
      const ex = kind.build(pool, { ...ctx(), random })!;
      counts.set(ex.wordIds[0]!, (counts.get(ex.wordIds[0]!) ?? 0) + 1);
    }
    for (const w of words) expect(Math.abs(counts.get(w.id)! / 2000 - 0.25)).toBeLessThan(0.04);
  });

  it("doesn't give the previous exercise's word again when there are others", () => {
    const words = vocab.slice(0, 2);
    const pool = buildPool(words, [], sets, { lessons: [], words: words.map((w) => w.id) });
    const kinds = [KIND_BY_ID.get("hanzi-card")!];
    let previous = nextExercise(kinds, pool, ctx(1))!;
    for (let seed = 2; seed < 40; seed++) {
      const next = nextExercise(kinds, pool, ctx(seed, previous.items))!;
      expect(next.wordIds).not.toEqual(previous.wordIds);
      previous = next;
    }
    expect(drawItem([vocab[0]!], (w) => w.id, ctx(1, [vocab[0]!.id]))).toBe(vocab[0]);
  });

  it("draws another kind when the pool can't make one, and gives up when it can make none", () => {
    const pool = buildPool(vocab.slice(0, 5), [], {}, { lessons: [], words: [] });
    const kinds = ["sentence-meaning", "class-fill", "hanzi-meaning"].map((id) => KIND_BY_ID.get(id)!);
    for (let seed = 1; seed <= 10; seed++)
      expect(nextExercise(kinds, pool, ctx(seed))!.kind).toBe("hanzi-meaning");
    expect(nextExercise(kinds.slice(0, 2), pool, ctx())).toBeNull();
    expect(nextExercise([], everything(), ctx())).toBeNull();
  });
});

describe("wrong options", () => {
  it("never share a meaning with the word (孩子/子女, 男孩/男孩子, 星期/周, 日/号, 什么/哪)", () => {
    const pairs = [
      ["haizi", "zinv"],
      ["zinv", "haizi"],
      ["nanhaizi", "nanhaizi-informal"],
      ["xingqi", "zhou"],
      ["zhou", "xingqi"],
      ["ri", "hao"],
      ["hao", "ri"],
      ["shenme", "na-cual"],
      ["na-cual", "shenme"],
    ];
    for (const [id, other] of pairs)
      for (let seed = 1; seed <= 40; seed++)
        for (const ex of [
          chooseMeaning("k", byId.get(id!)!, "hanzi", ctx(seed)),
          chooseHanzi("k", byId.get(id!)!, "meaning", ctx(seed)),
        ])
          expect(ex!.type === "choice" && ex!.options.map((o) => o.id), `${id} (seed ${seed})`).not.toContain(
            other,
          );
  });

  it("never sound like the word when it is asked by ear or by its pinyin", () => {
    const homophones = new Map<string, VocabEntry[]>();
    for (const w of vocab) {
      const key = w.pinyin
        .normalize("NFD")
        .replace(/[^a-z]/gi, "")
        .toLowerCase();
      homophones.set(key, [...(homophones.get(key) ?? []), w]);
    }
    const groups = [...homophones.values()].filter((g) => g.length > 1);
    expect(groups.length).toBeGreaterThan(0);
    for (const [word, ...others] of groups)
      for (let seed = 1; seed <= 20; seed++)
        for (const from of ["sound", "pinyin"] as const) {
          const ex = chooseHanzi("k", word!, from, ctx(seed));
          if (ex?.type !== "choice") continue;
          for (const other of others) expect(ex.options.map((o) => o.id)).not.toContain(other.id);
        }
  });

  it("of sentences are in the language of the right one, with other meanings", () => {
    const english = sentences.find((s) => s.lang === "en")!;
    for (let seed = 1; seed <= 10; seed++) {
      const ex = chooseSentence("k", "sentences", english, "hanzi", "meaning", ctx(seed));
      if (ex?.type !== "choice") throw new Error("no exercise");
      expect(ex.instruction).toMatch(/en inglés/);
      const texts = ex.options.map((o) => o.display.text);
      expect(new Set(texts).size).toBe(4);
      for (const text of texts)
        expect(sentences.some((s) => s.lang === "en" && s.translation === text)).toBe(true);
    }
  });
});

describe("sentences", () => {
  it("come from the real phrases and from the lessons' examples, each once", () => {
    expect(phrases.length).toBeGreaterThan(0);
    const own = classSentences(sets, vocab);
    expect(own.length).toBeGreaterThan(0);
    expect(sentences.length).toBeGreaterThan(phrases.length);
    expect(new Set(sentences.map((s) => s.zh.join(""))).size).toBe(sentences.length);
    for (const s of own) {
      expect(s.source).toBe("clase");
      expect(s.words.length).toBeGreaterThan(0);
    }
  });

  it("are those of the chosen lessons, or with one of the chosen words", () => {
    const lesson = lessons.lessons[1]!;
    const pool = buildPool(lesson.words, sentences, sets, { lessons: [lesson.id], words: [] });
    expect(pool.sentences.length).toBeGreaterThan(0);
    expect(pool.sentences.every((s) => s.lesson === lesson.id)).toBe(true);
    const word = lesson.words[0]!;
    const ofWord = buildPool([word], sentences, sets, { lessons: [], words: [word.id] });
    expect(ofWord.sentences.every((s) => s.words.includes(word.id))).toBe(true);
    expect(ofWord.curated.every((c) => c.word.id === word.id)).toBe(true);
  });

  it("accept the other translations and word orders the lessons give, built with tiles", () => {
    const withOrders = sentences.filter((s) => s.accept?.zh.length);
    const withTranslations = sentences.filter((s) => s.accept?.es.length);
    expect(withOrders.length).toBeGreaterThan(0);
    expect(withTranslations.length).toBeGreaterThan(0);
    for (const s of withOrders) {
      const ex = buildChinese("k", "sentences", s, "meaning", ctx());
      if (ex.type !== "tiles") throw new Error("not tiles");
      for (const alternative of s.accept!.zh)
        expect(checkTiles(ex, [alternative]).correct, alternative).toBe(true);
    }
    for (const s of withTranslations) {
      const ex = buildTranslation("k", s, ctx())!;
      if (ex.type !== "tiles") throw new Error("not tiles");
      for (const alternative of s.accept!.es)
        expect(checkTiles(ex, alternative.split(" ")).correct, alternative).toBe(true);
    }
  });

  it("translate into English the phrases that only have an English translation", () => {
    const english: SentenceItem = sentences.find((s) => s.lang === "en")!;
    const ex = buildTranslation("k", english, ctx())!;
    expect(ex.type === "tiles" && ex.lang).toBe("en");
    expect(ex.instruction).toBe("Traduce al inglés");
  });
});

describe("answer checking", () => {
  it("accepts the solution of the tiles exercises and nothing short of it", () => {
    for (let seed = 1; seed <= 40; seed++)
      for (const id of [
        "sentence-translated",
        "sentence-built",
        "sentence-dictation",
        "sentence-pinyin-built",
      ]) {
        const ex = KIND_BY_ID.get(id)!.build(everything(), ctx(seed))!;
        if (ex.type !== "tiles") throw new Error("not tiles");
        const tokens = ex.lang === "zh" ? [ex.solution] : ex.solution.split(" ");
        expect(checkTiles(ex, tokens).correct, ex.solution).toBe(true);
        // Without its first hanzi (not its first character: a phrase may open with “).
        const short = ex.lang === "zh" ? [ex.solution.replace(/\p{Script=Han}/u, "")] : tokens.slice(0, -1);
        expect(checkTiles(ex, short).correct, ex.solution).toBe(false);
      }
  });

  it("checks typed pinyin and Spanish leniently", () => {
    const typing = typePinyin("k", byId.get("laoshi")!, "sound", ctx());
    if (typing.type !== "typing") throw new Error("not a typing exercise");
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
    const ex = KIND_BY_ID.get("class-question")!.build(everything(), ctx())!;
    if (ex.type !== "choice") throw new Error("no choice exercise");
    expect(checkChoice(ex, ex.answerId).correct).toBe(true);
    expect(checkChoice(ex, ex.options.find((o) => o.id !== ex.answerId)!.id).correct).toBe(false);
  });
});

describe("session state machine", () => {
  const [first, second] = ["hanzi-meaning", "sound-hanzi"].map((id) =>
    KIND_BY_ID.get(id)!.build(everything(), ctx())!,
  );

  it("goes from each answer to its feedback and on, without end", () => {
    let s = initialSession(first!, 0);
    expect(accuracy(s)).toBeNull();
    s = sessionReducer(s, { type: "answer", result: { correct: false, solution: "x" } });
    expect(s.phase).toBe("feedback");
    expect(sessionReducer(s, { type: "answer", result: { correct: true } })).toBe(s); // once per exercise
    s = sessionReducer(s, { type: "next", exercise: second! });
    expect(s).toMatchObject({ phase: "answer", current: second, last: null });
    s = sessionReducer(s, { type: "answer", result: { correct: true } });
    expect(accuracy(s)).toBe(50);
    expect(mistakes(s).map((m) => m.exercise)).toEqual([first]);
    expect(sessionReducer(s, { type: "finish" }).phase).toBe("done");
  });

  it("counts ungraded exercises apart, and ends when nothing else can be made", () => {
    let s = sessionReducer(initialSession(first!, 0), { type: "practiced", exercise: second! });
    expect(s).toMatchObject({ practiced: 1, answered: 0, current: second });
    s = sessionReducer(s, { type: "next", exercise: null });
    expect(s.phase).toBe("done");
    expect(initialSession(null).phase).toBe("done");
  });
});

describe("the choices, in URLs and settings", () => {
  it("writes only what differs from the defaults, and reads it back", () => {
    expect(practiceQuery(config())).toBe("");
    const choices = config({
      lessons: ["3", "7"],
      answers: [],
      methods: ["typing", "draw"],
      excluded: ["hanzi-card"],
    });
    const query = practiceQuery(choices);
    expect(query).toBe("l=3,7&respondes=&forma=typing,draw&sin=hanzi-card");
    expect(parsePracticeQuery(new URLSearchParams(query))).toEqual(choices);
    expect(parsePracticeQuery(new URLSearchParams("id=ni-hao&ves=sound,nose"))).toEqual(
      config({ words: ["ni-hao"], prompts: ["sound"] }),
    );
  });

  it("are sanitised: unknown values dropped, a wrong type is the default", () => {
    expect(
      sanitizePractice({ contents: ["words", "poems"], prompts: "hanzi", lessons: ["1", "$x", 2] }),
    ).toEqual({
      ...DEFAULT_PRACTICE,
      contents: ["words"],
      lessons: ["1"],
    });
    expect(sanitizePractice(null)).toEqual(DEFAULT_PRACTICE);
  });

  it("are kept with the settings, which forget those of earlier versions", () => {
    const settings = sanitizeSettings({
      dailyGoal: 100,
      sessionLength: 20,
      speakingInLessons: true,
      theme: "dark",
    });
    expect(settings).not.toHaveProperty("dailyGoal");
    expect(settings).not.toHaveProperty("sessionLength");
    expect(settings.practice).toEqual(DEFAULT_PRACTICE);
    expect(sanitizeSettings({ practice: { answers: ["sound"] } }).practice.answers).toEqual(["sound"]);
  });
});

describe("the practice screen's plan", () => {
  it("lists every kind the choices let in, with why some won't come up", () => {
    const withSound = config({ answers: [...FACES] });
    const plan = planPractice(withSound, { silent: true, speechInput: true }, everything(), ctx());
    expect(plan.rows.length).toBe(KINDS.length);
    const sound = plan.rows.filter((r) => r.kind.prompt === "sound" || r.kind.answers.includes("sound"));
    expect(sound.every((r) => r.reason?.includes("silencioso"))).toBe(true);
    expect(plan.active).toBe(KINDS.length - sound.length);
  });

  it("says when the lessons have nothing of a kind, and counts the excluded ones out", () => {
    const pool = buildPool(vocab.slice(0, 5), [], {}, { lessons: [], words: [] });
    const plan = planPractice(config({ excluded: ["hanzi-meaning"] }), ENV, pool, ctx());
    expect(plan.rows.find((r) => r.kind.id === "sentence-meaning")!.reason).toMatch(/nada de este tipo/);
    expect(plan.rows.find((r) => r.kind.id === "hanzi-meaning")).toMatchObject({
      included: false,
      reason: null,
    });
    expect(plan.active).toBe(plan.rows.filter((r) => r.included && !r.reason).length);
    expect(planPractice(config({ prompts: [] }), ENV, null, ctx())).toEqual({ rows: [], active: 0 });
  });
});
