/**
 * The data that is downloaded apart from the app (packs.ts): each file is asked for once, when
 * something needs it or when the browser has nothing better to do (src/client.tsx), and what the
 * pages show is made from it here.
 */
import { resource, useResource, type Resource } from "../resource.ts";
import { allSentences } from "../exercises/pool.ts";
import type { SentenceItem } from "../exercises/types.ts";
import type { Phrase, Sentence, WordSet } from "../types.ts";
import {
  TOKEN_SEPARATOR,
  type ExercisesPack,
  type PackedDefinition,
  type PackedPhrase,
  type PackedSentence,
  type PackUrls,
  type WordsPack,
} from "./packs.ts";
import { VOCAB, VOCAB_POSITION } from "./vocab.ts";

declare const __PACK_URLS__: PackUrls | undefined;

/** Where the files are (the build fills it in). */
export const PACK_URLS: PackUrls =
  typeof __PACK_URLS__ === "undefined"
    ? {
        words: "/data/words.json",
        exercises: "/data/exercises.json",
        phrases: "/data/phrases.json",
        strokes: "/data/strokes.txt",
        dictionary: "/data/dictionary.txt",
      }
    : __PACK_URLS__;

export async function download(url: string): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}
const json = <T>(url: string): Resource<T> =>
  resource(async () => (await download(url)).json() as Promise<T>);

export const wordsPack = json<WordsPack>(PACK_URLS.words);
export const exercisesPack = json<ExercisesPack>(PACK_URLS.exercises);
export const phrasesPack = json<PackedPhrase[]>(PACK_URLS.phrases);

const sentence = ([zh, pinyin, es]: PackedSentence): Sentence => ({
  zh: zh ? zh.split(TOKEN_SEPARATOR) : [],
  pinyin,
  es,
});

/** What a word's page shows of the course: its note, its entries in CC-CEDICT and some sentences with it. */
export interface WordContent {
  note: string;
  definitions: PackedDefinition[];
  examples: Sentence[];
}

const MAX_EXAMPLES = 8;

/** Of the word at `position` in the vocabulary (undefined: not in the course): its own examples come first, then any other with it. */
export function wordContent(pack: WordsPack, hanzi: string, position: number | undefined): WordContent {
  const [note, own, definitions] = (position === undefined ? undefined : pack.words[position]) ?? ["", [], []];
  const found = new Map<string, PackedSentence>();
  const add = (example: PackedSentence) => {
    const text = example[0].replaceAll(TOKEN_SEPARATOR, "");
    if (text && !found.has(text)) found.set(text, example);
  };
  for (const i of own) add(pack.examples[i]!);
  for (const example of pack.examples) {
    if (found.size >= MAX_EXAMPLES) break;
    if (example[0].includes(hanzi) && example[0].split(TOKEN_SEPARATOR).includes(hanzi)) add(example);
  }
  return { note, definitions, examples: [...found.values()].slice(0, MAX_EXAMPLES).map(sentence) };
}

/** Everything a word's page shows apart from the vocabulary; `glosses`: of its characters. */
export interface WordPageData extends WordContent {
  glosses: Record<string, string>;
}

const pageData = new Map<string, WordPageData>();

function wordPageData(pack: WordsPack, hanzi: string, id: string | undefined): WordPageData {
  const key = `${id ?? ""} ${hanzi}`;
  let data = pageData.get(key);
  if (!data) {
    const glosses = Object.fromEntries(
      [...hanzi].flatMap((char) => (pack.chars[char] ? [[char, pack.chars[char]] as const] : [])),
    );
    const position = id === undefined ? undefined : VOCAB_POSITION.get(id);
    pageData.set(key, (data = { ...wordContent(pack, hanzi, position), glosses }));
  }
  return data;
}

/** What the page of a word shows, or nothing until it's there. */
export function useWordData(hanzi: string, id: string | undefined): WordPageData | undefined {
  const { value: pack } = useResource(wordsPack);
  return pack && wordPageData(pack, hanzi, id);
}

/** What the sessions practise: every word's examples and exercises, and the sentences. */
export interface SessionContent {
  sets: Record<string, WordSet>;
  sentences: SentenceItem[];
}

const wordSets = (words: WordsPack | undefined, exercises: ExercisesPack | undefined): SessionContent["sets"] =>
  words && exercises
    ? Object.fromEntries(
        VOCAB.map(({ id }, i): [string, WordSet] => [
          id,
          {
            examples: words.words[i]![1].map((at) => sentence(words.examples[at]!)),
            exercises: exercises[i] ?? [],
          },
        ]),
      )
    : {};

const unpackPhrases = (phrases: readonly PackedPhrase[]): Phrase[] =>
  phrases.map(([zh, pinyin, es, positions, lesson, source]) => ({
    zh: zh.split(TOKEN_SEPARATOR),
    pinyin,
    translation: es,
    lang: "es",
    words: positions.map((at) => VOCAB[at]!.id),
    lesson,
    source,
  }));

export function sessionContent(
  words: WordsPack | undefined,
  exercises: ExercisesPack | undefined,
  phrases: readonly PackedPhrase[] | null,
): SessionContent {
  const sets = wordSets(words, exercises);
  return { sets, sentences: allSentences(sets, phrases ? unpackPhrases(phrases) : [], VOCAB) };
}

const contents = new Map<boolean, SessionContent>();

/**
 * What a session practises, with the real phrases or without them, once what it's made of has come
 * (or failed to: then it does with the words). Made once, as soon as it can be (src/client.tsx).
 */
export function readySessionContent(withPhrases: boolean): SessionContent | undefined {
  const needed: Resource<unknown>[] = [wordsPack, exercisesPack, ...(withPhrases ? [phrasesPack] : [])];
  if (needed.some(({ value, error }) => value === undefined && !error)) return undefined;
  const ready = contents.get(withPhrases);
  if (ready) return ready;
  const made = sessionContent(
    wordsPack.value,
    exercisesPack.value,
    withPhrases ? (phrasesPack.value ?? []) : null,
  );
  if (needed.every(({ value }) => value !== undefined)) contents.set(withPhrases, made);
  return made;
}

export function useSessionContent(withPhrases: boolean): SessionContent | undefined {
  useResource(wordsPack);
  useResource(exercisesPack);
  useResource(withPhrases ? phrasesPack : null);
  return readySessionContent(withPhrases);
}
