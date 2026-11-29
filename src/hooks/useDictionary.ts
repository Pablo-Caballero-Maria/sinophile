"use client";
/**
 * CC-CEDICT in React: every search, lookup and segmentation is answered by the data worker
 * (src/worker/), which downloads and indexes the dictionary the first time, and TanStack Query
 * keeps each answer. Nothing is downloaded until a hook is enabled.
 */
import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { dataWorker } from "@/worker/client";
import type { DictEntry } from "@/lib/types";

export const DICTIONARY_ERROR = "No se pudo cargar el diccionario general.";

export const dictionarySearchQuery = (query: string, limit = 40) =>
  queryOptions({
    queryKey: ["cedict", "search", query, limit],
    queryFn: (): Promise<DictEntry[]> => dataWorker().searchDictionary(query, limit),
  });

export const definitionsQuery = (hanzi: string) =>
  queryOptions({
    queryKey: ["cedict", "define", hanzi],
    queryFn: (): Promise<DictEntry[]> => dataWorker().define(hanzi),
  });

export const segmentationQuery = (text: string) =>
  queryOptions({
    queryKey: ["cedict", "segment", text],
    queryFn: (): Promise<string[]> => dataWorker().segment(text),
  });

export interface DictionaryState<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
}

const state = <T>(
  query: { data: T | undefined; isPending: boolean; isError: boolean },
  enabled: boolean,
) => ({
  data: query.data,
  loading: enabled && query.isPending,
  error: query.isError ? DICTIONARY_ERROR : null,
});

/** CC-CEDICT's best matches for a query (none for an empty one); the last results stay while typing. */
export function useDictionarySearch(query: string, limit = 40): DictionaryState<DictEntry[]> {
  const enabled = query.length > 0;
  return state(
    useQuery({ ...dictionarySearchQuery(query, limit), enabled, placeholderData: keepPreviousData }),
    enabled,
  );
}

/** CC-CEDICT's entries for one headword. */
export function useDefinitions(hanzi: string): DictionaryState<DictEntry[]> {
  const enabled = hanzi.length > 0;
  return state(useQuery({ ...definitionsQuery(hanzi), enabled }), enabled);
}

/** Chinese text split into known words (the vocabulary's and CC-CEDICT's). */
export function useSegmentation(text: string): DictionaryState<string[]> {
  const enabled = text.length > 0;
  return state(useQuery({ ...segmentationQuery(text), enabled }), enabled);
}
