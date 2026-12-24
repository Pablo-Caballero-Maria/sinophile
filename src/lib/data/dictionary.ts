/**
 * CC-CEDICT for the pages: every search and lookup is answered by a worker
 * (src/worker/dictionary.worker.ts), started the first time (or before, with `warmUpDictionary`)
 * and kept for the whole visit.
 */
import { useLayoutEffect, useState } from "preact/hooks";
import { resourceFamily } from "../resource.ts";
import type { DictEntry } from "../types.ts";
import type { DictionaryRequest, DictionaryResponse } from "../../worker/dictionary.worker.ts";
import { PACK_URLS } from "./content.ts";

declare const __DICTIONARY_WORKER__: string | undefined;

/** The part of a Worker that is used (the tests bring their own). */
export type DictionaryWorker = Pick<Worker, "postMessage" | "onmessage" | "onerror">;

const spawn = (): DictionaryWorker =>
  new Worker(typeof __DICTIONARY_WORKER__ === "undefined" ? "/worker.js" : __DICTIONARY_WORKER__, {
    type: "module",
    name: PACK_URLS.dictionary,
  });

let create = spawn;
let worker: DictionaryWorker | null = null;
let lastId = 0;
const waiting = new Map<number, { resolve(entries: DictEntry[]): void; reject(error: Error): void }>();

function start(): DictionaryWorker {
  if (worker) return worker;
  worker = create();
  worker.onmessage = ({ data }: MessageEvent<DictionaryResponse>) => {
    const call = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.entries) call?.resolve(data.entries);
    else call?.reject(new Error(data.error));
  };
  // The worker itself couldn't be loaded: a new one the next time.
  worker.onerror = () => {
    worker = null;
    for (const call of waiting.values()) call.reject(new Error("worker"));
    waiting.clear();
  };
  return worker;
}

function ask(request: Omit<DictionaryRequest, "id">): Promise<DictEntry[]> {
  return new Promise((resolve, reject) => {
    const id = ++lastId;
    waiting.set(id, { resolve, reject });
    start().postMessage({ ...request, id });
  });
}

/** Tests: talk to what `factory` returns instead of a real worker (without it, back to the real one). */
export function connectDictionary(factory: () => DictionaryWorker = spawn): void {
  create = factory;
  worker = null;
  waiting.clear();
}

/** Downloads and prepares the dictionary, before anything is asked. */
export const warmUpDictionary = (): void => void start();

export const searchDictionary = (query: string): Promise<DictEntry[]> => ask({ search: query });
/** CC-CEDICT's entries for one headword. */
export const definitionsOf = resourceFamily((hanzi) => ask({ define: hanzi }));

export const DICTIONARY_ERROR = "No se pudo cargar el diccionario general.";

export interface DictionarySearch {
  /** What was found: the last results stay until the next ones come. */
  entries: DictEntry[] | null;
  error: string | null;
}

/** CC-CEDICT's best matches for a query (none for an empty one). */
export function useDictionarySearch(query: string): DictionarySearch {
  const [found, setFound] = useState<DictionarySearch>({ entries: null, error: null });
  useLayoutEffect(() => {
    if (!query) return setFound({ entries: null, error: null });
    let current = true;
    searchDictionary(query).then(
      (entries) => current && setFound({ entries, error: null }),
      () => current && setFound({ entries: null, error: DICTIONARY_ERROR }),
    );
    return () => {
      current = false;
    };
  }, [query]);
  return found;
}
