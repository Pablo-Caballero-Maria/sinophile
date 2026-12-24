/**
 * Runs before the dev server, the build, the tests and the type check (npm pre-scripts), and on
 * `npm run validate`.
 *
 *  1. Reads every lesson folder data/lección N/ and fails with a clear message on
 *     JSON syntax errors (Vercel then keeps serving the previous deployment).
 *  2. Validates vocab, exercises and phrases and prints any issues (never fails on them:
 *     the app shows them in Ajustes → Estado de los datos).
 *  3. Writes what the app is made with to src/generated/, checked and ready to use, so that the
 *     browser has nothing left to validate or to work out: the vocabulary, what each word
 *     teaches of the HSK list and the state of the data (part of the app's code), and the files
 *     that are downloaded apart (packs/, see src/lib/data/packs.ts).
 *
 * `--check` only validates (steps 1-2).
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  sanitizeAllExercises,
  sanitizeAllPhrases,
  sanitizeLessons,
  type Issue,
  type LessonBundle,
} from "../src/lib/data/validate.ts";
import { HSK, hskPieces } from "../src/lib/hsk.ts";
import { JsonSyntaxError, readDataDir, type RawData } from "./data-files.ts";
import {
  charactersOf,
  packDictionary,
  packExercises,
  packPhrases,
  packStrokes,
  type StrokeFile,
  packWords,
  type CedictEntry,
} from "./packs.ts";

const root = new URL("../", import.meta.url);
const path = (p: string) => fileURLToPath(new URL(p, root));
const checkOnly = process.argv.includes("--check");

let raw: RawData;
try {
  raw = readDataDir(path("data"));
} catch (error) {
  if (!(error instanceof JsonSyntaxError)) throw error;
  console.error(`\n❌ ${error.message}\n`);
  process.exit(1);
}

const bundle: LessonBundle = {
  lessons: raw.lessons.map(({ folder, vocab }) => ({ folder, vocab })),
  ignored: raw.ignored,
};
const exercisesByLesson = Object.fromEntries(
  raw.lessons.filter((l) => l.exercises !== null).map((l) => [l.folder, l.exercises]),
);
const phrasesByLesson = Object.fromEntries(
  raw.lessons.filter((l) => l.phrases !== null).map((l) => [l.folder, l.phrases]),
);
const vocab = sanitizeLessons(bundle);
const exercises = sanitizeAllExercises(exercisesByLesson, vocab.lessons);
const phrases = sanitizeAllPhrases(phrasesByLesson, vocab.lessons);

const icon = { error: "❌", warning: "⚠️ ", info: "ℹ️ " } as const;
const report = (issues: Issue[]) =>
  issues.forEach((issue) => console.log(`${icon[issue.level]} ${issue.message}`));
report([...vocab.issues, ...exercises.issues, ...phrases.issues]);
console.log(
  `✔ ${vocab.lessons.length} lecciones · ${vocab.entries.length} palabras · ` +
    `${Object.keys(exercises.file.words).length} con ejercicios propios` +
    (exercises.missing.length ? ` · ${exercises.missing.length} sin ejercicios` : "") +
    ` · ${phrases.phrases.length} frases reales`,
);
if (checkOnly) process.exit(0);

const write = (file: string, text: string) => writeFileSync(path(`src/generated/${file}`), text);
const writeJson = (file: string, value: unknown) => write(file, JSON.stringify(value));
rmSync(path("src/generated"), { recursive: true, force: true });
mkdirSync(path("src/generated/packs"), { recursive: true });

// The vocabulary, in the app's own code: a line of text per word, already checked.
const column = (text: string) => text.replace(/\s+/g, " ");
writeJson(
  "vocab.json",
  vocab.lessons.map(({ number, folder, words }) => [
    number,
    folder,
    words.map((w) => [w.id, w.hanzi, w.pinyin, w.es].map(column).join("\t")).join("\n"),
  ]),
);

// What Ajustes → Estado de los datos says of the files.
const missing = new Set(exercises.missing);
writeJson("status.json", {
  vocabIssues: vocab.issues.length,
  issues: [...vocab.issues, ...exercises.issues, ...phrases.issues],
  lessons: vocab.lessons.map((lesson) => ({
    missing: lesson.words.filter((w) => missing.has(w.id)).length,
    phrases: phrases.phrases.filter((p) => p.lesson === lesson.id).length,
  })),
});

// Which words of the HSK 2 list each word teaches (lib/hsk-count.ts), by their positions in both.
const hskSet = new Set(HSK.map((w) => w.hanzi));
writeJson("hsk.json", {
  total: HSK.length,
  words: vocab.entries.map(({ hanzi }) => {
    const { pieces, complete } = hskPieces(hanzi, hskSet);
    return [Number(complete), ...HSK.flatMap((w, i) => (pieces.includes(w.hanzi) ? [i] : []))];
  }),
});

// The files that are downloaded apart from the app (src/lib/data/packs.ts).
const sets = exercises.file.words;
const cedict = existsSync(path("data/cedict.json"))
  ? (JSON.parse(readFileSync(path("data/cedict.json"), "utf8")) as { entries: CedictEntry[] }).entries
  : [];
const chars = charactersOf(vocab.entries, sets);
const strokes = new Map<string, StrokeFile>();
for (const char of chars) {
  const source = path(`node_modules/hanzi-writer-data/${char}.json`);
  if (existsSync(source)) strokes.set(char, JSON.parse(readFileSync(source, "utf8")));
  else console.log(`ℹ️  Sin datos de trazos locales para ${char} (se usará la CDN).`);
}
writeJson("packs/words.json", packWords(vocab.entries, sets, cedict, chars));
writeJson("packs/exercises.json", packExercises(vocab.entries, sets));
writeJson("packs/phrases.json", packPhrases(vocab.entries, phrases.phrases));
write("packs/strokes.txt", packStrokes(strokes));
write("packs/dictionary.txt", packDictionary(cedict));
console.log(
  `✔ trazos de ${strokes.size}/${chars.length} caracteres · diccionario de ${cedict.length} entradas`,
);
