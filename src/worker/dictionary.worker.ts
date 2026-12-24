/**
 * The worker that searches CC-CEDICT (lib/cedict.ts), so typing never waits for it. It downloads
 * the dictionary as soon as it starts and answers in order; lib/data/dictionary.ts talks to it.
 */
import { Cedict } from "../lib/cedict.ts";
import type { DictEntry } from "../lib/types.ts";

/** What is asked for: the best matches of a query, or the entries of a headword. */
export interface DictionaryRequest {
  id: number;
  search?: string;
  define?: string;
}
export interface DictionaryResponse {
  id: number;
  entries?: DictEntry[];
  error?: string;
}

const scope = self as unknown as {
  name: string;
  onmessage: (event: { data: DictionaryRequest }) => void;
  postMessage(message: DictionaryResponse): void;
};

const open = async () => {
  // The page says where the file is in the worker's name.
  const response = await fetch(scope.name);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return new Cedict(await response.arrayBuffer());
};
let cedict = open();
cedict.catch(() => {}); // told to whoever asks

scope.onmessage = async ({ data: { id, search, define } }) => {
  try {
    const dictionary = await cedict;
    scope.postMessage({
      id,
      entries: search !== undefined ? dictionary.search(search) : dictionary.define(define ?? ""),
    });
  } catch (error) {
    scope.postMessage({ id, error: String(error) });
    cedict = open(); // another try for the next one
    cedict.catch(() => {});
  }
};
