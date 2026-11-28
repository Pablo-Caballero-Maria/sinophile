import { describe, expect, it } from "vitest";
import { parseSource, sourceCredit } from "./sources";

describe("the sources of real phrases", () => {
  it("reads a phrase's source and its reference", () => {
    expect(parseSource("tatoeba:12345")).toEqual({ id: "tatoeba", ref: "12345" });
    expect(parseSource("opensubtitles")).toEqual({ id: "opensubtitles", ref: undefined });
    expect(parseSource("wiktionary:")).toEqual({ id: "wiktionary", ref: undefined });
    expect(parseSource("toString")).toBeNull();
    expect(parseSource("nadie:1")).toBeNull();
  });

  it("credits a phrase with a link to the sentence, or to the source", () => {
    expect(sourceCredit("tatoeba:12345")).toEqual({
      label: "Tatoeba",
      license: "CC BY 2.0 FR",
      href: "https://tatoeba.org/es/sentences/show/12345",
    });
    expect(sourceCredit("wiktionary:書")?.href).toBe(
      `https://en.wiktionary.org/wiki/${encodeURIComponent("書")}#Chinese`,
    );
    expect(sourceCredit("opensubtitles")?.href).toBe("https://www.opensubtitles.org");
    expect(sourceCredit("mnemosyne")?.label).toMatch(/Mnemosyne/);
    expect(sourceCredit("nadie")).toBeNull();
  });
});
