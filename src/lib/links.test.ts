import { describe, expect, it } from "vitest";

import { dictionaryHref, wayTo, wordHref, type Way } from "./links";

describe("links to a word's page", () => {
  it("are by id for the course's words and by hanzi for the rest", () => {
    expect(wordHref("你好", "ni-hao")).toBe("/palabra?id=ni-hao");
    const { pathname, searchParams } = new URL(wordHref("电影院"), "https://x");
    expect([pathname, ...searchParams]).toEqual(["/palabra", ["h", "电影院"]]);
  });
});

describe("the way back from a word's page", () => {
  const tamen = wordHref("他们", "tamen");
  const ta = wordHref("他", "ta");
  const ye = wordHref("也"); // not in the course

  it("goes to the dictionary as it was: its search and the word's row", () => {
    for (const q of [undefined, "niño & 你", "computer"]) {
      const way = wayTo(tamen, dictionaryHref(q), []);
      expect(way).toHaveLength(1);
      const url = new URL(way[0]!, "https://x");
      expect(url.pathname).toBe("/diccionario");
      expect(url.searchParams.get("q")).toBe(q ?? null);
      expect(url.hash).toBe("#palabra-tamen");
    }
    expect(dictionaryHref()).toBe("/diccionario");
  });

  it("is none from anywhere else, and only the words' pages have one", () => {
    for (const here of ["/", "/leccion?id=3", "/progreso"]) expect(wayTo(tamen, here, [])).toEqual([]);
    for (const page of ["/", "/leccion?id=1", "/diccionario?q=ta"])
      for (const back of [false, true]) expect(wayTo(page, ta, [tamen], back)).toEqual([]);
  });

  it("goes word by word, and then to where the first was opened", () => {
    for (const from of ["/leccion?id=3", "/diccionario?q=ta"]) {
      const ways: Way[] = [];
      let here = from;
      let way: Way = [];
      for (const page of [tamen, ta, ye, tamen]) {
        way = wayTo(page, here, way);
        here = page;
        ways.push(way);
      }
      expect(way.slice(-3)).toEqual([tamen, ta, ye]);
      // «Volver», from the last to the first.
      for (const before of ways.slice(0, -1).reverse()) {
        const page = way.at(-1)!;
        way = wayTo(page, here, way, true);
        here = page;
        expect(way).toEqual(before);
      }
      expect(way).toEqual(from === "/leccion?id=3" ? [] : ["/diccionario?q=ta#palabra-tamen"]);
    }
  });

  it("isn't made longer by a word's link to itself", () => {
    expect(wayTo(ta, ta, [tamen])).toEqual([tamen]);
  });
});
