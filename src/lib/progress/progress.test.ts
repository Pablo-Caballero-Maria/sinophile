import { describe, expect, it } from "vitest";
import {
  diffProgress,
  emptyProgress,
  isEmptyProgress,
  mergeProgress,
  recordAnswer,
  recordTime,
  reviveProgress,
} from "./model";

describe("reviveProgress (untrusted JSON)", () => {
  it("keeps the answers of a progress from before 1.4, without its XP, boxes, achievements, records or exams", () => {
    const p = reviveProgress({
      version: 1,
      updatedAt: "2026-11-04T10:00:00.000Z",
      days: {
        "2026-11-04": { xp: 30, answered: 3, correct: 2, sessions: 1, ms: 9000 },
        "2026-11-05": { answered: 2, correct: 7, ms: -5 },
        $where: { answered: 1 },
        "2026-11-06": 7,
      },
      items: {
        "ni:meaning": { b: 6, d: "2026-11-05", s: 2, c: 1, t: 5 },
        "wo:pinyin": { s: 1, c: 3 },
        "a.b:meaning": { s: 1, c: 1, t: 1 },
        "ni:dancing": { s: 1, c: 1, t: 1 },
        "ta:writing": "x",
      },
      lessons: { "1": { sessions: 2, best: 100, last: "2026-11-04" } },
      exams: [{ id: "exam-1", date: "2026-11-04", lessons: [], total: 10, correct: 8, grade: 8, ms: 1 }],
      records: { infinite: 12, combo: 3 },
      achievements: { "first-session": "2026-11-04T10:00:00Z" },
    });
    expect(p).toEqual({
      version: 2,
      updatedAt: "2026-11-04T10:00:00.000Z",
      days: {
        "2026-11-04": { answered: 3, correct: 2, ms: 9000 },
        "2026-11-05": { answered: 2, correct: 2, ms: 0 },
      },
      items: { "ni:meaning": { s: 2, c: 1, t: 5 }, "wo:pinyin": { s: 1, c: 1, t: 0 } },
    });
  });

  it("never throws", () => {
    for (const junk of [null, 3, "x", [], { days: [], items: "no" }])
      expect(reviveProgress(junk)).toEqual(emptyProgress());
  });
});

describe("time without an answer", () => {
  it("counts for the day's time, not as an answer", () => {
    const p = recordTime(recordTime(emptyProgress(), 5000, "2026-11-06"), 3000, "2026-11-06");
    expect(p.days["2026-11-06"]).toEqual({ answered: 0, correct: 0, ms: 8000 });
    expect(p.items).toEqual({});
  });
});

describe("partial saves", () => {
  it("diffProgress contains only what changed, and merging it reproduces the new state", () => {
    let before = emptyProgress();
    for (const id of ["ni", "wo", "ta"])
      before = recordAnswer(before, id, "meaning", true, 1000, "2026-11-03");
    let after = recordAnswer(before, "ni", "pinyin", false, 2000, "2026-11-04");
    after = recordTime(after, 500, "2026-11-04");
    const patch = diffProgress(before, after);
    expect(Object.keys(patch.items)).toEqual(["ni:pinyin"]);
    expect(Object.keys(patch.days)).toEqual(["2026-11-04"]);
    expect(mergeProgress(before, patch)).toEqual(after);
    expect(isEmptyProgress(diffProgress(after, after))).toBe(true);
  });

  it("isEmptyProgress", () => {
    expect(isEmptyProgress(emptyProgress())).toBe(true);
    expect(isEmptyProgress(recordAnswer(emptyProgress(), "ni", "meaning", true, 10))).toBe(false);
  });
});
