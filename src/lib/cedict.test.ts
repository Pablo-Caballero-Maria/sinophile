import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { packDictionary, type CedictEntry } from "../../scripts/packs";
import { Cedict } from "./cedict";
import { indexVocab, search } from "./dictionary";

const read = (path: string) => readFileSync(new URL(path, import.meta.url));
const dictionary = (entries: CedictEntry[]) => new Cedict(new TextEncoder().encode(packDictionary(entries)));

describe("CC-CEDICT searched in its file", () => {
  it("searches by hanzi, pinyin (any notation) and English, and defines headwords", () => {
    const cedict = dictionary([
      ["你好", "nǐhǎo", "hello; hi"],
      ["电脑", "diànnǎo", "computer"],
      ["电", "diàn", "electric; electricity"],
      ["脑", "nǎo", "brain"],
      ["女儿", "nǚ'ér", "daughter (of 某人)"],
      ["咖啡馆", "kāfēiguǎn", "café; coffee shop"],
    ]);
    expect(cedict.size).toBe(6);
    const found = (query: string) => cedict.search(query).map((e) => e.hanzi);
    expect(found("hello")).toEqual(["你好"]);
    expect(found("dian4nao3")).toEqual(["电脑"]);
    expect(found("dian")).toEqual(["电", "电脑"]);
    expect(found("电")).toEqual(["电", "电脑"]);
    expect(found("nüer")).toEqual(["女儿"]);
    expect(found("cafe")).toEqual(["咖啡馆"]);
    expect(found("coff")).toEqual(["咖啡馆"]);
    expect(found("offee")).toEqual([]);
    expect(found(" ")).toEqual([]);
    expect(cedict.define("电")).toEqual([
      { hanzi: "电", pinyin: "diàn", meaning: "electric; electricity", source: "cedict" },
    ]);
    expect(cedict.define("女儿")[0]).toMatchObject({ pinyin: "nǚ'ér", meaning: "daughter (of 某人)" });
    expect(cedict.define("馆")).toEqual([]);
    expect(cedict.define("")).toEqual([]);
  });

  it("rejects a file of another shape", () => {
    expect(() => new Cedict(new TextEncoder().encode('{"error":"nope"}'))).toThrow("columns");
  });

  it("finds in the real one the same as going through its entries one by one", () => {
    const entries = (JSON.parse(read("../../data/cedict.json").toString()) as { entries: CedictEntry[] })
      .entries;
    const cedict = new Cedict(read("../generated/packs/dictionary.txt"));
    expect(cedict.size).toBe(entries.length);
    const all = indexVocab(entries.map(([hanzi, pinyin, es]) => ({ id: "", hanzi, pinyin, es, lesson: "" })));
    const plain = ({ hanzi, pinyin, meaning }: { hanzi: string; pinyin: string; meaning: string }) =>
      [hanzi, pinyin, meaning].join(" · ");
    for (const query of [
      ..."电脑 人 好 小狗 umbrella computer to the a hello cafe résumé beijing Běijīng bei3jing1 lv nü ni3hao3 xi'an".split(
        " ",
      ),
      ..."good morning|to eat|hello hi|x-ray|COVID|3|u.s.|part of speech|zh|shi4|q|中国人|abbr".split("|"),
    ])
      expect(cedict.search(query).map(plain), query).toEqual(search(all, query).map(plain));
    for (const i of [0, 1, 777, 54_321, entries.length - 1]) {
      const [hanzi, pinyin, meaning] = entries[i]!;
      expect(cedict.define(hanzi)).toContainEqual({ hanzi, pinyin, meaning, source: "cedict" });
    }
  });
});
