import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gradeDrawing, mediansToScreen, type Point } from "./drawing";
import { indexVocab, search } from "./dictionary";
import { VOCAB } from "./data/vocab";

const strokes = (char: string) =>
  JSON.parse(
    readFileSync(new URL(`../../node_modules/hanzi-writer-data/${char}.json`, import.meta.url), "utf8"),
  ) as { medians: number[][][] };

/** Simulates a learner drawing the medians in a 300px canvas, optionally shrunk/shifted. */
const drawLike = (medians: number[][][], scale = 1, dx = 0): Point[][] =>
  mediansToScreen(medians).map((stroke) =>
    stroke.map((p) => ({ x: ((p.x * scale) / 1024) * 300 + dx, y: ((p.y * scale) / 1024) * 300 })),
  );

describe("the shape of a drawing", () => {
  const grade = (char: string, drawn: Point[][]) => gradeDrawing(drawn, 300, strokes(char).medians);
  const draw = (char: string) => drawLike(strokes(char).medians);

  it("accepts a faithful drawing, even if small and off-centre", () => {
    for (const char of "我一人十餐") {
      expect(grade(char, draw(char)).passed, char).toBe(true);
      expect(grade(char, drawLike(strokes(char).medians, 0.6, 40)).passed, char).toBe(true);
    }
  });

  it("doesn't mind the order of the strokes, their direction or how many they are", () => {
    for (const char of "你国爱谢") {
      const drawn = draw(char);
      expect(grade(char, [...drawn].reverse()).passed, `${char} in another order`).toBe(true);
      expect(
        grade(
          char,
          drawn.map((s) => [...s].reverse()),
        ).passed,
        `${char} backwards`,
      ).toBe(true);
      const split = drawn.flatMap((s) => {
        const half = Math.ceil(s.length / 2);
        return s.length > 3 ? [s.slice(0, half), s.slice(half - 1)] : [s];
      });
      expect(grade(char, split).passed, `${char} in more strokes`).toBe(true);
    }
    // 口 in a single stroke, as it is often written.
    expect(grade("口", [draw("口").flat()]).passed).toBe(true);
  });

  it("accepts an unsteady hand", () => {
    const wavy = draw("家").map((s, i) =>
      s.map((p, k) => ({ x: p.x + 7 * Math.sin(i * 2 + k), y: p.y + 7 * Math.cos(i * 3 + k) })),
    );
    expect(grade("家", wavy).passed).toBe(true);
  });

  it("rejects another character, a missing stroke, scribbles and an empty box", () => {
    for (const [asked, drawn] of ["你我", "日目", "大太", "木本", "人十", "三二", "爸妈"].map((p) => [...p]))
      expect(grade(asked!, draw(drawn!)).passed, `${drawn} for ${asked}`).toBe(false);
    const incomplete = grade("你", draw("你").slice(0, 5));
    expect(incomplete.passed).toBe(false);
    expect(incomplete.strokeOk).toContain(false);
    const scribble = Array.from({ length: 80 }, (_, i) => ({
      x: 150 + 140 * Math.sin(i * 2.4),
      y: 150 + 140 * Math.cos(i * 1.7),
    }));
    for (const char of "一你餐") expect(grade(char, [scribble]).passed, char).toBe(false);
    expect(grade("你", [])).toMatchObject({ score: 0, passed: false });
  });

  it("says which strokes are out of place", () => {
    const { drawnOk, passed } = grade("十", [
      ...draw("十"),
      [
        { x: 60, y: 60 },
        { x: 110, y: 110 },
      ],
    ]);
    expect(drawnOk).toEqual([true, true, false]);
    expect(passed).toBe(false);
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
