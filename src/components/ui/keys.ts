import { useLayoutEffect } from "preact/hooks";

/**
 * Enter does `action` while the component is there (null: nothing). One press, one action: the key
 * that checked an answer doesn't go on as well, nor does keeping it down.
 */
export function useEnter(action: (() => void) | null): void {
  useLayoutEffect(() => {
    if (!action) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.isComposing || e.defaultPrevented) return;
      e.preventDefault();
      if (!e.repeat) action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [action]);
}
