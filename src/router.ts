/**
 * Going from page to page without loading them: the links of the pages are plain `<a href>`, and a
 * single listener takes those of this site. The next page is drawn right there, in the same turn
 * of the event, with the back button and the scroll positions left to the browser.
 *
 * And it doesn't wait for the finger or the button to be lifted when the press alone already says
 * what's wanted, which saves the 50 to 100 ms that a click takes: with a mouse, on any link and on
 * the buttons marked with `data-press` (those of a session); with a finger or a pencil, on those
 * that are in a bar fixed to the screen (`data-bar`) or on any if the page fits in it: elsewhere, a press
 * may be the start of a scroll.
 */

import { wayTo, type Way } from "./lib/links";

export interface Route {
  path: string;
  /** "?id=3", or "". */
  search: string;
  params: URLSearchParams;
  /** The pages gone through to this one, that «Volver» undoes (lib/links.ts). */
  way: Way;
  /** The address of the page that's left, when going to this one. */
  from?: string;
}

/** Draws a page. If it's still there from before, or the same as then, returns the height it was left at. */
export type Show = (route: Route) => number | undefined;

/** The page at an address of this site. */
export const routeOf = (
  { pathname, search }: Pick<Location, "pathname" | "search">,
  way: Way = [],
): Route => ({
  path: pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname,
  search,
  params: new URLSearchParams(search),
  way,
});

let show: Show = () => undefined;
/** The page being shown, without the hash. */
let shown = "";
let shownWay: Way = [];
const here = () => location.pathname + location.search;

/** The way to the page that's seen: with its entry of the history, so it's still there if it's loaded again. */
const wayHere = (): Way => {
  const { way } = (history.state ?? {}) as { way?: Way };
  return Array.isArray(way) ? (way as Way) : [];
};
const sameWay = (a: Way, b: Way) => a.length === b.length && a.every((page, i) => page === b[i]);

/** The page at the browser's address. */
export const currentRoute = (): Route => routeOf(location, wayHere());

const draw = () => {
  const from = shown;
  shown = here();
  shownWay = wayHere();
  return show({ ...currentRoute(), from });
};

/** The page that's seen has now another address (the dictionary's has what's being searched). */
export function readdress(href: string): void {
  try {
    history.replaceState(history.state, "", href);
  } catch {
    return; // Safari only takes 100 in a few seconds; the next one will do
  }
  shown = here();
}

/** (In the page that's seen: those got ready ahead may have the same ids.) */
const scrollToHash = (hash: string) =>
  document
    .querySelector(`main > :not([inert]) #${CSS.escape(decodeURIComponent(hash.slice(1)))}`)
    ?.scrollIntoView();

/**
 * Goes to a page of the app; `back`: with «Volver» (the links marked with `data-back`). The hash only says where in it: it isn't kept in the address, or the
 * browser would go there again, and not to where the page was, when coming back to it.
 */
export function navigate(href: string, back = false): void {
  const url = new URL(href, location.href);
  const page = url.pathname + url.search;
  if (page !== here()) history.pushState({ way: wayTo(page, here(), wayHere(), back) }, "", page);
  const height = draw();
  // Any other link opens a page at its top, even if it's still there from before. And so do always the
  // sections of the bar, with nothing after their path.
  if (back && height !== undefined && (url.search || url.hash)) window.scrollTo(0, height);
  else if (url.hash) scrollToHash(url.hash);
  else window.scrollTo(0, 0);
}

const modified = (e: MouseEvent) => e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

/** The page of this site a click there goes to, if it's one the app draws. */
function linkedPage(target: Element): string | null {
  const link = target.closest("a");
  if (!link || link.origin !== location.origin || link.target || link.hasAttribute("download")) return null;
  if (link.pathname.includes(".")) return null; // a file
  // Only the hash changes: the browser does it.
  if (link.hash && link.pathname + link.search === here()) return null;
  return link.href;
}

const goesBack = (target: Element) => target.closest("a[data-back]") !== null;

/** The page that a click there would draw, just as it would be drawn. */
export function linkedRoute(target: Element): Route | null {
  const page = linkedPage(target);
  if (!page) return null;
  const url = new URL(page);
  return routeOf(url, wayTo(url.pathname + url.search, here(), wayHere(), goesBack(target)));
}

const scrolls = () => document.documentElement.scrollHeight > window.innerHeight;

/** Acts on a press; true if it did. */
function press(event: PointerEvent): boolean {
  const target = event.target as Element;
  if (modified(event) || !event.isPrimary) return false;
  if (event.pointerType !== "mouse" && !target.closest("[data-bar]") && scrolls()) return false;
  const page = linkedPage(target);
  if (page) {
    navigate(page, goesBack(target));
    return true;
  }
  const button = target.closest<HTMLButtonElement>("button[data-press]");
  if (!button || button.disabled) return false;
  button.click();
  return true;
}

export function startRouter(render: Show): void {
  show = render;
  shown = here();
  shownWay = wayHere();
  /** The press already did its work: the click it ends in, wherever it falls now, does nothing. */
  let done = false;
  document.addEventListener("pointerdown", (event) => {
    done = false; // before anything it does
    done = press(event);
  });
  document.addEventListener(
    "click",
    (event) => {
      if (done && event.isTrusted && event.detail) {
        done = false;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (event.defaultPrevented || modified(event)) return;
      const target = event.target as Element;
      const page = linkedPage(target);
      if (!page) return;
      event.preventDefault();
      navigate(page, goesBack(target));
    },
    true,
  );
  // Dragging what was pressed would leave the press without its click.
  document.addEventListener("dragstart", (event) => done && event.preventDefault());
  window.addEventListener("popstate", () => {
    if (here() === shown && sameWay(wayHere(), shownWay)) return;
    const height = draw();
    if (height !== undefined) window.scrollTo(0, height);
  });
}
