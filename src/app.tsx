/**
 * Every page of the app, by its path, and the ones that are got ready ahead (lib/ahead.ts says which):
 * they're already in the document, drawn and measured in the very place they'd take, only that they
 * can't be seen. To go to one of them is to uncover it. The dictionary and a lesson stay there too when
 * they're left, so that coming back from a word finds them as they were: the search, the list and its height.
 */
import type { ComponentType, VNode } from "preact";
import { useLayoutEffect, useReducer } from "preact/hooks";
import { Shell } from "@/components/layout/Shell";
import type { Way } from "@/lib/links";
import type { Route } from "@/router";
import Account from "@/pages/Account";
import Dictionary from "@/pages/Dictionary";
import Home from "@/pages/Home";
import Lesson from "@/pages/Lesson";
import NotFound from "@/pages/NotFound";
import Practice from "@/pages/Practice";
import Progress from "@/pages/Progress";
import Session from "@/pages/Session";
import Settings from "@/pages/Settings";
import Word from "@/pages/Word";
import { PAGE_PATHS, type PagePath } from "@/paths";

export interface PageProps {
  params: URLSearchParams;
  /** The pages gone through to this one (only the words' pages have them). */
  way?: Way;
}

const PAGES: Record<PagePath, ComponentType<PageProps>> = {
  "/": Home,
  "/diccionario": Dictionary,
  "/progreso": Progress,
  "/ajustes": Settings,
  "/cuenta": Account,
  "/leccion": Lesson,
  "/palabra": Word,
  "/practicar": Practice,
  "/sesion": Session,
};

/** Those with a list of words, which stay in the document when they're left: the last of each. */
const STAY: readonly string[] = ["/diccionario", "/leccion"] satisfies PagePath[];

const isPage = (path: string): path is PagePath => (PAGE_PATHS as readonly string[]).includes(path);

interface Drawn {
  key: number;
  path: string;
  /** A page opened again with another address is another page. */
  address: string;
  /** And the same word reached by another way, too. */
  way: string;
  page: VNode;
  /** The height at which it was left, if it was (only those of STAY are still here then). */
  left?: number;
}

/** The pages in the document: the one that's seen, those got ready and those that were left and stay. */
let drawn: Drawn[] = [];
let seen: Drawn | undefined;
let lastKey = 0;
let height: number | undefined;
/** Where the pages of words were left, by their address and way: they don't stay, but are drawn again the same. */
const wordHeights = new Map<string, number>();
let redraw: (() => void) | undefined;

const addressOf = ({ path, search }: Route) => path + search;
const wayOf = ({ way }: Route) => way.join(" "); // addresses have no spaces
const placeOf = ({ address, way }: Drawn) => `${address} ${way}`;
const isOf = (route: Route) => {
  const address = addressOf(route);
  const way = wayOf(route);
  return (page: Drawn) => page.address === address && page.way === way;
};
/** Got ready, and not seen yet. */
const isReady = (page: Drawn) => page !== seen && page.left === undefined;

function pageOf(route: Route): Drawn {
  const Page = isPage(route.path) ? PAGES[route.path] : NotFound;
  const key = ++lastKey;
  // Always the same element, so what's drawn stays as it is while others come and go.
  return {
    key,
    path: route.path,
    address: addressOf(route),
    way: wayOf(route),
    page: <Page key={key} params={route.params} way={route.way} />,
  };
}

/** Out of sight, where the page would be with the document scrolled to its beginning. */
function placeAhead(): string {
  const main = document.querySelector("main")!;
  const { left, width } = main.getBoundingClientRect();
  const { paddingLeft, paddingRight, paddingTop } = getComputedStyle(main);
  const top = document.querySelector("header")!.offsetHeight + parseFloat(paddingTop);
  const inner = width - parseFloat(paddingLeft) - parseFloat(paddingRight);
  return `left:${left + parseFloat(paddingLeft)}px;width:${inner}px;top:${top}px`;
}
let place = "";

function Pages({ shown }: { shown: number }) {
  const [, update] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    redraw = () => update(0);
    return () => {
      redraw = undefined;
      drawn = [];
      seen = undefined;
    };
  }, []);
  return drawn.map(({ key, page }) => (
    <div
      key={key}
      className={
        key === shown ? "flow-root" : "invisible fixed flow-root h-dvh overflow-hidden contain-strict"
      }
      style={key === shown ? undefined : place}
      inert={key !== shown}
    >
      {page}
    </div>
  ));
}

/**
 * Gets a page ready, and lets go of those that were, except the ones `keep` says. Practice sessions
 * aren't: each one is different, and starts by speaking.
 */
export function getReady(route: Route, keep: (address: string) => boolean): void {
  if (!redraw || route.path === "/sesion" || drawn.some(isOf(route))) return;
  place = placeAhead();
  drawn = [...drawn.filter((page) => !isReady(page) || keep(page.address)), pageOf(route)];
  redraw();
}

/** Lets go of the pages got ready, if there are: something they were measured or drawn with has changed. */
export function forgetReady(): void {
  if (!drawn.some(isReady)) return;
  drawn = drawn.filter((page) => !isReady(page));
  redraw?.();
}

/** Leaves the page that's seen. It goes, unless it's one of STAY: that one takes the place of its last. */
function leave(page: Drawn): void {
  seen = undefined;
  if (!STAY.includes(page.path)) {
    if (page.path === "/palabra") wordHeights.set(placeOf(page), window.scrollY);
    drawn = drawn.filter((other) => other !== page);
    return;
  }
  drawn = drawn.filter(
    (other) =>
      other === page ||
      (other.address !== page.address && (other.left === undefined || other.path !== page.path)),
  );
  page.left = window.scrollY;
  place = placeAhead();
}

/** The height at which the page that's seen had been left, if it's known. */
export const heightLeft = (): number | undefined => height;

export function App({ route }: { route: Route }) {
  height = undefined;
  // Practice sessions are full-screen and distraction-free.
  if (route.path === "/sesion") return pageOf(route).page;
  // Its address may have changed since it was opened.
  if (seen && route.from) seen.address = route.from;
  if (seen && !isOf(route)(seen)) leave(seen);
  if (!seen) {
    seen = drawn.find(isOf(route));
    if (!seen) drawn = [...drawn, (seen = pageOf(route))];
    height = seen.left ?? wordHeights.get(placeOf(seen));
    seen.left = undefined;
  }
  return (
    <Shell path={route.path}>
      <Pages shown={seen.key} />
    </Shell>
  );
}
