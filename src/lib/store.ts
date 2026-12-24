/**
 * The app's stores (settings, progress and the account state): a value, its subscribers, and two
 * ways of changing it:
 *
 * - `set`: a local change (the learner did something). Subscribers re-render and the change
 *   handlers run: that's how the account layer (lib/account/client.ts) learns what to upload.
 * - `load`: data that is already saved elsewhere (the account, just downloaded). Subscribers
 *   re-render, nothing is uploaded.
 *
 * Nothing is persisted in the browser.
 */
import { useLayoutEffect, useReducer, useRef } from "preact/hooks";

export interface Store<T> {
  readonly initial: T;
  get(): T;
  /** A local change (the learner did something): notifies subscribers and change handlers. */
  set(next: T | ((current: T) => T)): void;
  /** Replaces the state with data that is already saved elsewhere: notifies subscribers only. */
  load(next: T): void;
  /** Called on every change of the state (set or load). */
  subscribe(listener: () => void): () => void;
  /** Called after every `set` with the new and the previous state. */
  onChange(handler: (next: T, prev: T) => void): () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  const handlers = new Set<(next: T, prev: T) => void>();
  const load = (next: T) => {
    value = next;
    for (const listener of listeners) listener();
  };
  return {
    initial,
    get: () => value,
    set(next) {
      const prev = value;
      const changed = typeof next === "function" ? (next as (current: T) => T)(prev) : next;
      if (changed === prev) return;
      load(changed);
      for (const handler of handlers) handler(changed, prev);
    },
    load,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    onChange(handler) {
      handlers.add(handler);
      return () => void handlers.delete(handler);
    },
  };
}

/**
 * The store's state in a component; with a selector, only that part (the component re-renders
 * only when it changes).
 */
export function useStore<T>(store: Store<T>): T;
export function useStore<T, S>(store: Store<T>, select: (state: T) => S): S;
export function useStore<T, S>(store: Store<T>, select?: (state: T) => S): T | S {
  const [, update] = useReducer((n: number) => n + 1, 0);
  const read = () => (select ? select(store.get()) : store.get());
  const value = read();
  const latest = useRef({ read, value });
  latest.current = { read, value };
  useLayoutEffect(() => {
    const check = () => {
      if (!Object.is(latest.current.read(), latest.current.value)) update(0);
    };
    check(); // it may have changed between the render and now
    return store.subscribe(check);
  }, [store]);
  return value;
}
