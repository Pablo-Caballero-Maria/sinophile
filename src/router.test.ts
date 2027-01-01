// @vitest-environment jsdom
import { fireEvent } from "@testing-library/preact";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

import { currentRoute, navigate, readdress, startRouter, type Show } from "./router";

const show = vi.fn<Show>();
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
  show.mockReset();
  vi.mocked(window.scrollTo).mockClear();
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

it("comes back with «Volver» to the height a page was left at; any other link opens it at the top", () => {
  /** Where a page that had been left at 700 is shown. */
  const heightAt = (href: string, back: boolean) => {
    document.body.innerHTML = `<a id="link" href="${href}" ${back ? "data-back" : ""}><span id="in">Ir</span></a>`;
    show.mockReturnValueOnce(700);
    fireEvent.click(get("in"));
    return vi.mocked(window.scrollTo).mock.lastCall!.at(1);
  };
  expect(heightAt("/diccionario?q=shi", true)).toBe(700);
  expect(heightAt("/leccion?id=3", true)).toBe(700);
  expect(heightAt("/diccionario#palabra-shi", true)).toBe(700);
  // The browser would go to the row by itself when coming back.
  expect(location.pathname + location.hash).toBe("/diccionario");

  expect(heightAt("/leccion?id=3", false)).toBe(0);
  expect(heightAt("/diccionario", false)).toBe(0);
  // A section of the bar, always.
  expect(heightAt("/diccionario", true)).toBe(0);

  navigate("/leccion?id=3", true); // it wasn't there any more
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0);
});

it("gives another address to the page that's seen without drawing it, and says it when it's left", async () => {
  navigate("/diccionario");
  show.mockClear();
  readdress("/diccionario?q=shi");
  expect(location.search).toBe("?q=shi");
  expect(show).not.toHaveBeenCalled();

  navigate("/palabra?h=是");
  expect(show).toHaveBeenLastCalledWith(
    expect.objectContaining({ path: "/palabra", from: "/diccionario?q=shi" }),
  );

  show.mockReturnValue(700);
  history.back();
  await vi.waitFor(() => expect(show).toHaveBeenCalledTimes(2));
  expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ path: "/diccionario", search: "?q=shi" }));
  expect(window.scrollTo).toHaveBeenLastCalledWith(0, 700);
});

it("keeps the way to a word's page with its entry of the history, never in its address", async () => {
  const shown = () => {
    const { path, search, way } = show.mock.lastCall![0];
    return [path + search, way];
  };
  navigate("/diccionario?q=ta");
  navigate("/palabra?id=tamen");
  navigate("/palabra?id=ta");
  const toTamen = ["/diccionario?q=ta#palabra-tamen"];
  expect(shown()).toEqual(["/palabra?id=ta", [...toTamen, "/palabra?id=tamen"]]);
  expect(location.href).toMatch(/\/palabra\?id=ta$/);
  // Loaded again, the page is the same.
  expect(currentRoute()).toMatchObject({ search: "?id=ta", way: [...toTamen, "/palabra?id=tamen"] });

  navigate("/palabra?id=tamen", true); // «Volver»
  expect(shown()).toEqual(["/palabra?id=tamen", toTamen]);
  const calls = show.mock.calls.length;
  history.back();
  await vi.waitFor(() => expect(show).toHaveBeenCalledTimes(calls + 1));
  expect(shown()).toEqual(["/palabra?id=ta", [...toTamen, "/palabra?id=tamen"]]);
});
