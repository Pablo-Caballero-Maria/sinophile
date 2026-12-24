// @vitest-environment jsdom
import { fireEvent } from "@testing-library/preact";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

import { startRouter, type Route } from "./router";

const show = vi.fn<(route: Route) => void>();
beforeAll(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  startRouter(show);
});

const root = document.documentElement;
/** Whether the page is longer than the screen. */
const long = (is: boolean) =>
  Object.defineProperty(root, "scrollHeight", { value: is ? 5000 : 100, configurable: true });

beforeEach(() => {
  long(true);
  history.replaceState(null, "", "/");
  document.body.innerHTML = `
    <a id="lesson" href="/leccion?id=3">Lección 3</a>
    <a id="file" href="/icon.svg">Icono</a>
    <a id="other" href="https://example.org/leccion">Otro sitio</a>
    <nav data-bar><a id="tab" href="/progreso">Progreso</a></nav>
    <button id="go" data-press>Seguir</button>`;
  // jsdom can't go to other pages: what the router leaves to the browser is stopped here.
  document.body.onclick = (event) => event.preventDefault();
  show.mockClear();
});

const get = (id: string) => document.getElementById(id)!;
const pointer = (pointerType: string) => ({ pointerType, isPrimary: true, button: 0 });

it("draws the page of a link without loading it", () => {
  fireEvent.click(get("lesson"));
  expect(location.pathname + location.search).toBe("/leccion?id=3");
  expect(show).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ path: "/leccion", search: "?id=3" }),
  );
  expect(show.mock.lastCall![0].params.get("id")).toBe("3");
});

it("leaves files, other sites and new tabs to the browser", () => {
  fireEvent.click(get("file"));
  fireEvent.click(get("other"));
  fireEvent.click(get("lesson"), { ctrlKey: true });
  expect(show).not.toHaveBeenCalled();
});

it("goes at the press of the mouse, and with a finger only where it can't be the start of a scroll", () => {
  fireEvent.pointerDown(get("lesson"), pointer("mouse"));
  expect(show).toHaveBeenCalledTimes(1);

  fireEvent.pointerDown(get("lesson"), pointer("touch"));
  expect(show).toHaveBeenCalledTimes(1);
  fireEvent.pointerDown(get("tab"), pointer("touch"));
  expect(show).toHaveBeenCalledTimes(2);
  long(false);
  fireEvent.pointerDown(get("lesson"), pointer("touch"));
  expect(show).toHaveBeenCalledTimes(3);
});

it("presses the marked buttons once, whatever the button of the mouse", () => {
  const onClick = vi.fn();
  get("go").addEventListener("click", onClick);
  fireEvent.pointerDown(get("go"), { ...pointer("mouse"), button: 2 });
  expect(onClick).not.toHaveBeenCalled();
  fireEvent.pointerDown(get("go"), pointer("mouse"));
  expect(onClick).toHaveBeenCalledOnce();
});
