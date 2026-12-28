import { describe, expect, it } from "vitest";
import type { VocabEntry } from "../src/lib/types";
import { glossesFor, type CedictEntry } from "./packs";

const cedict: CedictEntry[] = [
  ["听", "yǐn", "smile (archaic)"],
  ["听", "tīng", "to listen"],
  ["不要", "bùyào", "don't!"],
  ["医院", "yīyuàn", "hospital"],
  ["院", "yuàn", "courtyard"],
  ["长", "cháng", "long"],
  ["长", "zhǎng", "to grow"],
  ["电脑城", "diànnǎochéng", "computer mall"],
];
const hsk = (hanzi: string, pinyin: string) => ({ hanzi, pinyin, level: 1, pos: "" });

describe("the glosses the app brings", () => {
  const glosses = glossesFor(
    ["长"],
    [{ id: "zhang", hanzi: "长", pinyin: "zhǎng", es: "crecer", lesson: "1" } satisfies VocabEntry],
    [hsk("听", "tīng"), hsk("不要", "búyào"), hsk("医院", "yīyuàn"), hsk("姓名", "xìngmíng")],
    cedict,
  );

  it("are those of the HSK words, their characters and the ones asked for, and no others", () => {
    expect(glosses).toMatchObject({ 医院: ["yīyuàn", "hospital"], 院: ["yuàn", "courtyard"] });
    expect(glosses).not.toHaveProperty("电脑城");
    expect(glosses).not.toHaveProperty("医");
  });

  it("have the reading that is taught, not the first one", () => {
    expect(glosses.听).toEqual(["tīng", "to listen"]);
    expect(glosses.长).toEqual(["zhǎng", "to grow"]);
    // The syllabus writes the change of tone of 不, and CC-CEDICT doesn't.
    expect(glosses.不要).toEqual(["bùyào", "don't!"]);
    expect(glosses.姓名).toEqual(["xìngmíng", ""]);
  });
});
