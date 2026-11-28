import { describe, expect, it } from "vitest";
import { strokePath } from "./drawing";
import { indexVocab, search } from "./dictionary";
import { VOCAB } from "./data/vocab";

describe("drawing preview path", () => {
  it("draws nothing without points and a dot for a single point", () => {
    expect(strokePath([])).toBe("");
    expect(strokePath([{ x: 3, y: 4 }])).toBe("M3 4L3 4");
  });

  it("smooths through midpoints, like the canvas", () => {
    expect(
      strokePath([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 20 },
      ]),
    ).toBe("M0 0Q0 0 5 0Q10 0 10 10");
  });
});

describe("dictionary search", () => {
  const items = indexVocab(VOCAB);
  it("finds by hanzi, pinyin (any notation) and Spanish", () => {
    expect(search(items, "老师")[0].hanzi).toBe("老师");
    expect(search(items, "laoshi")[0].hanzi).toBe("老师");
    expect(search(items, "lao3shi1")[0].hanzi).toBe("老师");
    expect(search(items, "profesor")[0].hanzi).toBe("老师");
    expect(search(items, "espanol")[0].hanzi).toBe("西班牙语");
    expect(search(items, "ta").map((e) => e.hanzi)).toEqual(expect.arrayContaining(["他", "她"]));
  });
});
