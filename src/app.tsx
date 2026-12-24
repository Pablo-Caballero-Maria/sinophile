/**
 * Every page of the app, by its path, and the ones that are got ready ahead (lib/ahead.ts says which):
 * they're already in the document, drawn and measured in the very place they'd take, only that they
 * can't be seen. To go to one of them is to uncover it.
 */
import type { ComponentType, VNode } from "preact";
import { useLayoutEffect, useReducer } from "preact/hooks";
import { Shell } from "@/components/layout/Shell";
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

const isPage = (path: string): path is PagePath => (PAGE_PATHS as readonly string[]).includes(path);

interface Drawn {
  /** Its address: a page opened again with another one is another page. */
  key: string;
  page: VNode;
  /** Already seen: when it's left it goes, and next time it starts afresh. */
  seen?: boolean;
}

/** The pages in the document: the one that's seen and those got ready. */
let drawn: Drawn[] = [];
let redraw: (() => void) | undefined;

const keyOf = ({ path, search }: Route) => path + search;

function pageOf(route: Route): Drawn {
  const Page = isPage(route.path) ? PAGES[route.path] : NotFound;
  const key = keyOf(route);
  // Always the same element, so what's drawn stays as it is while others come and go.
  return { key, page: <Page key={key} params={route.params} /> };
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

function Pages({ shown }: { shown: string }) {
  const [, update] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    redraw = () => update(0);
    return () => {
      redraw = undefined;
      drawn = [];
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
export function getReady(route: Route, keep: (key: string) => boolean): void {
  if (!redraw || route.path === "/sesion" || drawn.some(({ key }) => key === keyOf(route))) return;
  place = placeAhead();
  drawn = [...drawn.filter(({ key, seen }) => seen || keep(key)), pageOf(route)];
  redraw();
}

/** Lets go of the pages got ready, if there are: something they were measured or drawn with has changed. */
export function forgetReady(): void {
  if (!drawn.some(({ seen }) => !seen)) return;
  drawn = drawn.filter(({ seen }) => seen);
  redraw?.();
}

export function App({ route }: { route: Route }) {
  // Practice sessions are full-screen and distraction-free.
  if (route.path === "/sesion") return pageOf(route).page;
  const key = keyOf(route);
  // The page that's left goes; those that were ready stay so.
  drawn = drawn.filter((page) => page.key === key || !page.seen);
  let page = drawn.find((page) => page.key === key);
  if (!page) drawn = [...drawn, (page = pageOf(route))];
  page.seen = true;
  return (
    <Shell path={route.path}>
      <Pages shown={key} />
    </Shell>
  );
}
