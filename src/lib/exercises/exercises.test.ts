import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readDataDir } from "../../../scripts/data-files";
import { sanitizeAllExercises, sanitizeAllPhrases, sanitizeLessons } from "../data/validate";
import { seededRandom } from "../random";
import { sanitizeSettings } from "../settings/model";
import type { VocabEntry } from "../types";
import { checkChoice, checkTiles, checkTyping } from "./check";
import {
  DEFAULT_PRACTICE,
  FACES,
  isAvailable,
  parsePracticeQuery,
  practiceSettingsSchema,
  sessionHref,
  type Environment,
  type Mode,
} from "./config";
import { nextExercise, sessionKinds } from "./generate";
import { CARD_KINDS, CLASS_KINDS, OTHER_KINDS, type ExerciseKind } from "./kinds";
import { allSentences, buildPool, classSentences, drawItem, type GenContext, type Pool } from "./pool";
import { buildChinese, buildTranslation, chooseSentence } from "./sentences";
import { accuracy, initialSession, mistakes, sessionReducer } from "./session";
import type { Exercise } from "./types";
import { chooseHanzi, chooseMeaning, typePinyin } from "./words";

const KINDS = [...CLASS_KINDS, ...OTHER_KINDS, ...CARD_KINDS.words, ...CARD_KINDS.sentences];
const KIND_BY_ID = new Map(KINDS.map((k) => [k.id, k]));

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
const kindsOf = (mode: Mode, env = ENV, contents = DEFAULT_PRACTICE.contents) =>
  sessionKinds({ mode, contents }, env);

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
const TYPE_OF_METHOD: Record<ExerciseKind["method"], Exercise["type"]> = {
  choice: "choice",
  typing: "typing",
  tiles: "tiles",
  match: "match",
  write: "write",
  speak: "speak",
  card: "flashcard",
};

/** What the exercise shows first, as a face. */
function shownFace(ex: Exercise): string {
  switch (ex.type) {
    case "flashcard":
      return "meaning";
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
  it("has one kind per id, and only speaking asks for the sound", () => {
    expect(KIND_BY_ID.size).toBe(KINDS.length);
    for (const kind of KINDS) expect(kind.method === "speak", kind.id).toBe(kind.answers.includes("sound"));
  });

  it("asks a word for every face from every other face", () => {
    const words = OTHER_KINDS.filter((k) => !k.id.startsWith("sentence"));
    for (const prompt of FACES)
      for (const answer of FACES) {
        if (prompt === answer && prompt !== "sound") continue;
        expect(
          words.some((k) => k.prompt === prompt && k.answers.includes(answer)),
          `${prompt} → ${answer}`,
        ).toBe(true);
      }
  });

  it.each(KINDS.map((k) => [k.id, k] as const))(
    "builds valid exercises of %s from the whole course",
    (_, kind) => {
      for (let seed = 1; seed <= 15; seed++) {
        const ex = kind.build(everything(), ctx(seed));
        expect(ex, `seed ${seed}`).not.toBeNull();
        assertValid(ex!);
        expect(ex!.kind).toBe(kind.id);
        expect(ex!.type).toBe(TYPE_OF_METHOD[kind.method]);
        expect(shownFace(ex!)).toBe(kind.prompt);
      }
    },
  );
});

describe("what each mode gives", () => {
  const ids = (mode: Mode, env?: Environment) =>
    kindsOf(mode, env)
      .flat()
      .map((k) => k.id);
  const methods = (mode: Mode, env?: Environment) =>
    new Set(
      kindsOf(mode, env)
        .flat()
        .map((k) => k.method),
    );

  it("«clase»: the lessons' exercises, writing, listening, speaking, typing… but no flashcards", () => {
    expect(ids("clase")).toEqual([...CLASS_KINDS, ...OTHER_KINDS].map((k) => k.id));
    expect(methods("clase")).toEqual(new Set(["choice", "tiles", "typing", "match", "write", "speak"]));
    expect(ids("clase")).toEqual(
      expect.arrayContaining([
        "class-fill",
        "class-dialogue",
        "class-question",
        "sentence-heard",
        "hanzi-spoken",
      ]),
    );
  });

  it("«infinito»: only flashcards from the Spanish, of words, sentences or both", () => {
    expect(ids("infinito")).toEqual(["word-card", "sentence-card"]);
    expect(kindsOf("infinito", ENV, ["sentences"]).flat()).toEqual(CARD_KINDS.sentences);
    for (const kind of kindsOf("infinito").flat())
      expect(kind).toMatchObject({ prompt: "meaning", answers: ["hanzi", "pinyin"] });
  });

  it("«escritura»: only writing by hand", () => {
    expect(methods("escritura")).toEqual(new Set(["write"]));
  });

  it("in silent mode there is no listening or speaking, and without a microphone no speaking", () => {
    for (const mode of ["clase", "escritura"] as const) {
      const silent = kindsOf(mode, { silent: true, speechInput: true }).flat();
      expect(silent.length).toBeGreaterThan(0);
      expect(silent.some((k) => k.prompt === "sound" || k.answers.includes("sound"))).toBe(false);
    }
    const noMicrophone = { silent: false, speechInput: false };
    expect(methods("clase", noMicrophone).has("speak")).toBe(false);
    expect(isAvailable(KIND_BY_ID.get("sound-hanzi")!, noMicrophone)).toBe(true);
  });
});

describe("the next exercise, at random", () => {
  /** How many times out of `n` each kind comes up. */
  function tally(groups: Parameters<typeof nextExercise>[0], n: number, seed: number) {
    const pool = everything();
    const random = seededRandom(seed);
    const counts = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const { kind } = nextExercise(groups, pool, { ...ctx(), random })!;
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    return counts;
  }

  it("gives the lessons' own exercises half of the time in a class, every kind of them about as often", () => {
    const counts = tally(kindsOf("clase"), 1500, 11);
    const share = (kinds: readonly ExerciseKind[]) =>
      kinds.reduce((n, k) => n + (counts.get(k.id) ?? 0), 0) / 1500;
    expect(Math.abs(share(CLASS_KINDS) - 0.5)).toBeLessThan(0.05);
    for (const kind of CLASS_KINDS) expect(Math.abs(share([kind]) - 0.1)).toBeLessThan(0.04);
    for (const kind of OTHER_KINDS) expect(counts.get(kind.id), kind.id).toBeGreaterThan(0);
  });

  it("gives as many cards of words as of sentences", () => {
    const counts = tally(kindsOf("infinito"), 1500, 3);
    expect(Math.abs(counts.get("word-card")! / 1500 - 0.5)).toBeLessThan(0.05);
  });

  it("draws the words uniformly too, whatever was practised before", () => {
    const words = vocab.slice(0, 4);
    const pool = buildPool(words, sentences, sets, { lessons: [], words: words.map((w) => w.id) });
    const kind = KIND_BY_ID.get("word-card")!;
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
    let previous = nextExercise([CARD_KINDS.words], pool, ctx(1))!;
    for (let seed = 2; seed < 40; seed++) {
      const next = nextExercise([CARD_KINDS.words], pool, ctx(seed, previous.items))!;
      expect(next.wordIds).not.toEqual(previous.wordIds);
      previous = next;
    }
    expect(drawItem([vocab[0]!], (w) => w.id, ctx(1, [vocab[0]!.id]))).toBe(vocab[0]);
  });

  it("draws another kind when the pool can't make one, and gives up when it can make none", () => {
    const pool = buildPool(vocab.slice(0, 5), [], {}, { lessons: [], words: [] });
    const meaning = [KIND_BY_ID.get("hanzi-meaning")!];
    for (let seed = 1; seed <= 10; seed++)
      expect(nextExercise([CLASS_KINDS, meaning], pool, ctx(seed))!.kind).toBe("hanzi-meaning");
    expect(nextExercise([CLASS_KINDS, CARD_KINDS.sentences], pool, ctx())).toBeNull();
    expect(nextExercise([[]], everything(), ctx())).toBeNull();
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

  it("of sentences have other meanings", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const ex = chooseSentence("k", "sentences", sentences[seed]!, "hanzi", "meaning", ctx(seed));
      if (ex?.type !== "choice") throw new Error("no exercise");
      expect(new Set(ex.options.map((o) => o.display.text)).size).toBe(4);
    }
  });
});

describe("sentences", () => {
  it("come from the real phrases and from the lessons' examples, each once", () => {
    expect(phrases.length).toBeGreaterThan(0);
    const own = classSentences(sets, vocab);
    expect(own.length).toBeGreaterThan(0);
    expect(sentences.length).toBeGreaterThan(own.length);
    expect(new Set(sentences.map((s) => s.zh.join(""))).size).toBe(sentences.length);
    for (const s of own) {
      expect(s.source).toBe("clase");
      expect(s.words.length).toBeGreaterThan(0);
    }
  });

  it("are always translated into Spanish: the phrases only in English are left out", () => {
    const english = new Set(phrases.filter((p) => p.lang === "en").map((p) => p.zh.join("")));
    const own = new Set(classSentences(sets, vocab).map((s) => s.zh.join("")));
    expect(english.size).toBeGreaterThan(0);
    for (const s of sentences)
      expect(english.has(s.zh.join("")) && !own.has(s.zh.join("")), s.zh.join("")).toBe(false);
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

  it("counts the flashcards apart, and ends when nothing else can be made", () => {
    let s = sessionReducer(initialSession(first!, 0), { type: "practiced", exercise: second! });
    expect(s).toMatchObject({ practiced: 1, answered: 0, current: second });
    s = sessionReducer(s, { type: "next", exercise: null });
    expect(s.phase).toBe("done");
    expect(initialSession(null).phase).toBe("done");
  });
});

describe("the choices, in URLs and settings", () => {
  it("link to a session, and are read back", () => {
    expect(sessionHref("clase")).toBe("/sesion?modo=clase");
    expect(sessionHref("infinito", DEFAULT_PRACTICE)).toBe("/sesion?modo=infinito");
    // What the cards are of only matters to them.
    expect(sessionHref("clase", { lessons: ["3", "7"], contents: ["words"] })).toBe(
      "/sesion?modo=clase&l=3,7",
    );
    const href = sessionHref("infinito", { lessons: ["3"], contents: ["sentences"] });
    expect(href).toBe("/sesion?modo=infinito&l=3&contenido=sentences");
    expect(parsePracticeQuery(new URL(href, "https://x").searchParams)).toEqual({
      mode: "infinito",
      lessons: ["3"],
      contents: ["sentences"],
      words: [],
    });
    expect(sessionHref("escritura", { words: ["ni-hao"] })).toBe("/sesion?modo=escritura&id=ni-hao");
  });

  it("are a class of every lesson when the link says nothing, or nothing known (links of earlier versions)", () => {
    const everyLesson = { ...DEFAULT_PRACTICE, mode: "clase", words: [] };
    expect(parsePracticeQuery(new URLSearchParams())).toEqual(everyLesson);
    expect(parsePracticeQuery(new URLSearchParams("modo=examen&ves=sound&forma=choice&contenido=x"))).toEqual(
      everyLesson,
    );
  });

  it("are sanitised: unknown values dropped, a wrong type or no contents is the default", () => {
    const clean = (raw: unknown) => practiceSettingsSchema.parse(raw);
    expect(clean({ contents: ["words", "poems"], lessons: ["1", "$x", 2] })).toEqual({
      contents: ["words"],
      lessons: ["1"],
    });
    expect(clean({ contents: [], lessons: "1" })).toEqual(DEFAULT_PRACTICE);
    expect(clean(null)).toEqual(DEFAULT_PRACTICE);
  });

  it("are kept with the settings, which forget those of earlier versions", () => {
    const settings = sanitizeSettings({
      dailyGoal: 100,
      theme: "dark",
      practice: { lessons: ["2"], prompts: ["hanzi"], methods: ["typing"], excluded: ["hanzi-card"] },
    });
    expect(settings).not.toHaveProperty("dailyGoal");
    expect(settings.practice).toEqual({ ...DEFAULT_PRACTICE, lessons: ["2"] });
    expect(sanitizeSettings({}).practice).toEqual(DEFAULT_PRACTICE);
  });
});
