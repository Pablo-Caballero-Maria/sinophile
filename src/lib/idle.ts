/** How long after the last touch or key the browser is taken as idle (ms). */
const QUIET = 400;
let lastInput = -Infinity;
if (typeof document !== "undefined")
  for (const event of ["pointerdown", "pointerup", "keydown", "wheel", "touchmove"])
    document.addEventListener(event, () => (lastInput = performance.now()), { passive: true, capture: true });

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const idle = () =>
  new Promise<void>((resolve) => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(() => resolve(), { timeout: 1000 });
    else setTimeout(resolve, 16); // Safari
  });

/** Runs each task when there's nothing better to do, one at a time so that none delays a tap. */
export async function whenIdle(tasks: Iterable<() => unknown>): Promise<void> {
  for (const task of tasks) {
    for (;;) {
      await idle();
      const wait = lastInput + QUIET - performance.now();
      if (wait <= 0) break;
      await pause(wait);
    }
    try {
      await task();
    } catch {
      /* it will be done, or fail, when it's needed */
    }
  }
}
