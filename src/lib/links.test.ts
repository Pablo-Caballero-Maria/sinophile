import { describe, expect, it } from "vitest";

import { dictionaryBack, dictionaryHref, wordHref } from "./links";

/** Where "Volver" goes from the page a link opens. */
const backFrom = (href: string) => dictionaryBack(new URL(href, "https://x").searchParams.get("volver"));

describe("links to a word's page", () => {
  it("are by id for the course's words and by hanzi for the rest", () => {
    expect(wordHref("你好", "ni-hao")).toBe("/palabra?id=ni-hao");
    expect(new URL(wordHref("电影院"), "https://x").searchParams.get("h")).toBe("电影院");
    expect(backFrom(wordHref("你好", "ni-hao"))).toBeNull();
  });

  it("carry the way back to the dictionary: its search and the word's row", () => {
    for (const from of [{}, { id: "ni-hao" }, { q: "niño & 你", id: "hai-zi" }, { q: "computer" }]) {
      const back = dictionaryHref(from);
      expect(backFrom(wordHref("你", "ni", back))).toBe(back);
      const url = new URL(back, "https://x");
      expect(url.pathname).toBe("/diccionario");
      expect(url.searchParams.get("q")).toBe(from.q ?? null);
      expect(url.hash).toBe(from.id ? `#palabra-${from.id}` : "");
    }
    expect(dictionaryHref()).toBe("/diccionario");
  });

  it("don't lead anywhere else", () => {
    for (const volver of [
      null,
      "",
      "https://example.com",
      "//example.com",
      "javascript:alert(1)",
      "/diccionarios",
    ])
      expect(dictionaryBack(volver), String(volver)).toBeNull();
  });
});
