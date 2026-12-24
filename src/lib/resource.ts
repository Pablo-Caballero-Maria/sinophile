/**
 * Something asked for once and kept for the whole visit (a data file, a word's translation…).
 * Once it's there it can be read at once, so that a page showing it is drawn whole on the first go.
 */
import { useLayoutEffect, useReducer } from "preact/hooks";

export interface Resource<T> {
  /** What was loaded, if it already was. */
  value: T | undefined;
  /** Why the last attempt failed (another is made the next time it's needed). */
  error: Error | undefined;
  /** Asks for it, unless it's already there or on its way. */
  load(): Promise<T>;
  /** Called when it arrives or fails. */
  subscribe(listener: () => void): () => void;
}

export function resource<T>(fetcher: () => Promise<T>): Resource<T> {
  const listeners = new Set<() => void>();
  let loading: Promise<T> | null = null;
  const self: Resource<T> = {
    value: undefined,
    error: undefined,
    load() {
      loading ??= fetcher().then(
        (value) => {
          self.value = value;
          self.error = undefined;
          for (const listener of listeners) listener();
          return value;
        },
        (error: unknown) => {
          loading = null;
          self.error = error instanceof Error ? error : new Error(String(error));
          for (const listener of listeners) listener();
          throw self.error;
        },
      );
      return loading;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return self;
}

/** A resource in a component, which asks for it (not while it's null) and is drawn again when it arrives. */
export function useResource<T>(of: Resource<T> | null): Pick<Resource<T>, "value" | "error"> {
  const [, update] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    if (!of || of.value !== undefined) return;
    const stop = of.subscribe(() => update(0));
    of.load().catch(() => {}); // the error is drawn
    return stop;
  }, [of]);
  return { value: of?.value, error: of?.error };
}

/** One resource per key ("雨伞" → its translation), made the first time it's asked for. */
export function resourceFamily<T>(fetcher: (key: string) => Promise<T>): (key: string) => Resource<T> {
  const made = new Map<string, Resource<T>>();
  return (key) => {
    let one = made.get(key);
    if (!one) made.set(key, (one = resource(() => fetcher(key))));
    return one;
  };
}
