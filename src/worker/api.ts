/**
 * What the data worker (data.worker.ts) does off the page's main thread, so typing in the
 * dictionary or opening a session never freezes the page:
 *
 * - CC-CEDICT, the general dictionary: 108 000 entries downloaded once (7 MB), checked with zod,
 *   indexed (canonical pinyin, normalised glosses, headwords) and then searched on every keystroke;
 * - the segmentation of translated sentences into known words (the vocabulary and CC-CEDICT);
 * - the exercises and real phrases of every lesson, downloaded and validated (thousands of entries).
 *
 * Plain async functions over `fetchJson`, so the tests call them directly or through a
 * MessageChannel, as the page does through the worker (Comlink).
 */
import { fetchJson as defaultFetchJson } from "../lib/data/fetch-json.ts";
import { loadExercises, loadPhrases, type FetchJson } from "../lib/data/load.ts";
import { VOCAB } from "../lib/data/vocab.ts";
import {
  byHeadword,
  CEDICT_URL,
  indexCedict,
  search,
  segmentText,
  type DictIndex,
} from "../lib/dictionary.ts";
import type { DictEntry } from "../lib/types.ts";

/** CC-CEDICT, indexed for searches and for exact lookups. */
interface Cedict {
  items: DictIndex;
  headwords: Map<string, DictEntry[]>;
  /** Every word the segmentation knows: the vocabulary's and CC-CEDICT's. */
  known: Set<string>;
}

export function createDataApi(fetchJson: FetchJson = defaultFetchJson) {
  let cedict: Promise<Cedict> | null = null;

  /** Downloads and indexes CC-CEDICT the first time; a failed download is tried again next time. */
  const dictionary = (): Promise<Cedict> =>
    (cedict ??= fetchJson(CEDICT_URL)
      .then((raw) => {
        const items = indexCedict(raw);
        const headwords = byHeadword(items);
        return { items, headwords, known: new Set([...VOCAB.map((w) => w.hanzi), ...headwords.keys()]) };
      })
      .catch((error: unknown) => {
        cedict = null;
        throw error;
      }));

  return {
    /** The exercises of every lesson, checked (validate.ts). */
    exercises: () => loadExercises(fetchJson),
    /** The real phrases of every lesson, checked (validate.ts). */
    phrases: () => loadPhrases(fetchJson),
    /** The CC-CEDICT entries that best match a query (hanzi, pinyin, English). */
    async searchDictionary(query: string, limit = 40): Promise<DictEntry[]> {
      return search((await dictionary()).items, query, limit);
    },
    /** CC-CEDICT's entries for exactly this headword. */
    async define(hanzi: string): Promise<DictEntry[]> {
      return (await dictionary()).headwords.get(hanzi) ?? [];
    },
    /** Chinese text split into the longest known words (single characters otherwise). */
    async segment(text: string): Promise<string[]> {
      return segmentText(text, (await dictionary()).known);
    },
  };
}

export type DataApi = ReturnType<typeof createDataApi>;
