/**
 * Which pages are got ready before they're asked for (app.tsx draws them out of sight):
 *
 * - the sections of the bar, always, in the spare moments after each change of page;
 * - any other, as soon as it's known where the learner is going: when the mouse stops on a link or a
 *   finger touches it. The click comes 50 to 100 ms later, and by then there's only to show it.
 */
import { forgetReady, getReady } from "@/app";
import { linkedPage, routeOf } from "@/router";
import { whenIdle } from "./idle";
import { settingsStore } from "./settings/store";

const SECTIONS = ["/", "/diccionario", "/progreso"];

/** The mouse passes over many links on its way to one (ms). */
const PAUSE = 30;

let started = false;
let working = false;
let changed = false;

/** Gets the sections ready again, those that aren't. */
export async function readySections(): Promise<void> {
  changed = true;
  if (!started || working) return;
  working = true;
  while (changed) {
    changed = false;
    await whenIdle(SECTIONS.map((pathname) => () => getReady(routeOf({ pathname, search: "" }), () => true)));
  }
  working = false;
}

export function startAhead(): void {
  started = true;
  void readySections();

  let timer: ReturnType<typeof setTimeout>;
  const goingTo = (target: EventTarget | null, wait: number) => {
    clearTimeout(timer);
    const href = linkedPage(target as Element);
    if (href)
      timer = setTimeout(
        () => getReady(routeOf(new URL(href)), (address) => SECTIONS.includes(address)),
        wait,
      );
  };
  document.addEventListener("pointerover", ({ pointerType, target }) => {
    if (pointerType === "mouse") goingTo(target, PAUSE);
  });
  document.addEventListener("pointerdown", ({ pointerType, target }) => {
    if (pointerType !== "mouse") goingTo(target, 0);
  });

  // They'd have to be measured, or coloured, again.
  const again = () => {
    forgetReady();
    void readySections();
  };
  let { innerWidth } = window;
  window.addEventListener("resize", () => {
    if (window.innerWidth === innerWidth) return; // the keyboard, or the browser's own bar
    ({ innerWidth } = window);
    again();
  });
  settingsStore.subscribe(again);
}
