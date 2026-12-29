import { describe, expect, it } from "vitest";

import { dictionaryHref, nextWordHref, wordBack, wordHref } from "./links";

/** Where "Volver" goes from the page a link opens. */
const paramsOf = (href: string) => new URL(href, "https://x").searchParams;
const backFrom = (href: string) => wordBack(paramsOf(href));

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
      expect(wordBack(new URLSearchParams(volver === null ? {} : { volver })), String(volver)).toBeNull();
  });

  it("go back word by word, and then to where the first was opened", () => {
    for (const dictionary of [undefined, dictionaryHref({ q: "niño & 你", id: "tamen" })]) {
      const first = wordHref("他们", "tamen", dictionary);
      const second = nextWordHref(paramsOf(first), "他", "ta");
      const third = nextWordHref(paramsOf(second), "也"); // not in the course
      const fourth = nextWordHref(paramsOf(third), "他们", "tamen"); // again
      expect(paramsOf(fourth).get("id")).toBe("tamen");
      expect(backFrom(fourth)).toBe(third);
      expect(backFrom(third)).toBe(second);
      expect(backFrom(second)).toBe(first);
      expect(backFrom(first)).toBe(dictionary ?? null);
    }
  });

  it("of a word to itself don't make the way longer", () => {
    const word = nextWordHref(paramsOf(wordHref("他们", "tamen")), "他", "ta");
    expect(nextWordHref(paramsOf(word), "他", "ta")).toBe(word);
    const other = wordHref("也");
    expect(nextWordHref(paramsOf(other), "也")).toBe(other);
  });
});
