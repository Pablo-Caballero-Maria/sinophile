import { describe, expect, it } from "vitest";
import { LESSONS } from "./data/vocab";
import {
  emptyProgress,
  isPractised,
  lessonTally,
  mergeProgress,
  ratio,
  recordAnswer,
  skillTally,
  totals,
  wordTally,
} from "./progress/model";
import { pick, sample, secureRandom, seededRandom, shuffle } from "./random";
import { addDays, daysBetween, normalizeLatin, normalizeZh, spanishWords, splitMeanings } from "./text";

describe("text helpers", () => {
  it("normalises Spanish and Chinese", () => {
    expect(normalizeLatin("¡Hola, Él es Compañero!")).toBe("hola el es companero");
    expect(normalizeZh("你好，老师！")).toBe("你好老师");
    expect(splitMeanings("amigo / amiga; colega (informal)")).toEqual(["amigo", "amiga", "colega"]);
    expect(spanishWords("¿Eres estudiante?")).toEqual(["Eres", "estudiante"]);
  });
  it("does date arithmetic across months", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(daysBetween("2026-11-03", "2026-11-10")).toBe(7);
  });
});

describe("randomness", () => {
  it("draws uniform numbers in [0, 1) from the cryptographic generator", () => {
    const draws = Array.from({ length: 20_000 }, secureRandom);
    expect(draws.every((x) => x >= 0 && x < 1)).toBe(true);
    // Ten equal bins: each should get about a tenth (±1.5 %, many standard deviations away by chance).
    const bins = Array.from({ length: 10 }, (_, b) => draws.filter((x) => Math.floor(x * 10) === b).length);
    for (const count of bins) expect(Math.abs(count / draws.length - 0.1)).toBeLessThan(0.015);
    expect(new Set(draws).size).toBe(draws.length);
  });

  it("replays a seeded generator, shuffles into permutations and picks every item", () => {
    expect(Array.from({ length: 3 }, seededRandom(7))).toEqual(Array.from({ length: 3 }, seededRandom(7)));
    const items = [1, 2, 3, 4, 5, 6];
    expect([...shuffle(items, seededRandom(1))].sort()).toEqual(items);
    expect(new Set(sample(items, 4, seededRandom(2))).size).toBe(4);
    const random = seededRandom(3);
    expect(new Set(Array.from({ length: 200 }, () => pick(items, random)))).toEqual(new Set(items));
  });
});

describe("progress model", () => {
  it("counts the answers per word and skill and per day, with their time", () => {
    let p = emptyProgress();
    p = recordAnswer(p, "ni", "meaning", true, 4000, "2026-11-01", 10);
    p = recordAnswer(p, "ni", "meaning", false, 6000, "2026-11-01", 20);
    p = recordAnswer(p, "ni", "pinyin", true, 0, "2026-11-02", 30);
    expect(p.items["ni:meaning"]).toEqual({ s: 2, c: 1, t: 20 });
    expect(p.days["2026-11-01"]).toEqual({ answered: 2, correct: 1, ms: 10_000 });
    expect(wordTally(p, "ni")).toEqual({ answered: 3, correct: 2 });
    expect(isPractised(p, "ni")).toBe(true);
    expect(isPractised(p, "wo")).toBe(false);
    expect(totals(p)).toEqual({ answered: 3, correct: 2, ms: 10_000, days: 2 });
    expect(ratio({ answered: 4, correct: 3 })).toBe(0.75);
    expect(ratio({ answered: 0, correct: 0 })).toBeNull();
  });

  it("adds up the answers of a skill and of a real lesson", () => {
    const lesson = LESSONS[0]!;
    const [first, second] = lesson.words;
    let p = recordAnswer(emptyProgress(), first!.id, "writing", true, 0);
    p = recordAnswer(p, second!.id, "writing", false, 0);
    p = recordAnswer(p, second!.id, "meaning", true, 0);
    expect(skillTally(p, lesson.words, "writing")).toEqual({ answered: 2, correct: 1 });
    expect(lessonTally(p, lesson)).toEqual({ answered: 3, correct: 2, practised: 2 });
  });

  it("merges two devices without losing work", () => {
    const base = recordAnswer(emptyProgress(), "ni", "meaning", true, 10, "2026-11-01", 1);
    const a = recordAnswer(base, "wo", "meaning", true, 10, "2026-11-02", 2);
    const b = recordAnswer(base, "ta-m", "pinyin", false, 30, "2026-11-02", 3);
    const merged = mergeProgress(a, b);
    expect(Object.keys(merged.items).sort()).toEqual(["ni:meaning", "ta-m:pinyin", "wo:meaning"]);
    expect(merged.days["2026-11-02"]).toEqual({ answered: 1, correct: 1, ms: 30 });
    expect(mergeProgress(merged, merged)).toEqual(merged);
    // The same item on both: the latest answer wins.
    const later = recordAnswer(base, "ni", "meaning", false, 10, "2026-11-02", 9);
    expect(mergeProgress(later, a).items["ni:meaning"]).toEqual({ s: 2, c: 1, t: 9 });
  });
});
