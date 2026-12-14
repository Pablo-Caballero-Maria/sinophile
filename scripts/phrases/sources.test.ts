import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { VocabEntry } from "../../src/lib/types";
import { cachePath, makeDownloader, NotFoundError } from "./download";
import { asCandidates, phrasesFileText, readBlocklist, recordsOf, writePhraseFiles } from "./files";
import { buildLexicon, cleanChinese, segment } from "./lexicon";
import { bz2Lines, zipEntries, zipLines } from "./lines";
import { mnemosyne, parseMnemosyne } from "./sources/mnemosyne";
import {
  matchingLines,
  mostFrequentTranslations,
  opensubtitles,
  OPENSUBTITLES,
  opusEntry,
  opusUrl,
  subtitleSentence,
} from "./sources/opus";
import { pickTranslation, readLinks, readSentences, tatoeba } from "./sources/tatoeba";
import { isSentence, kaikkiUrl, parseKaikki, wiktionary } from "./sources/wiktionary";
import type { CollectContext } from "./types";

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "phrases-test-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

async function* linesOf(lines: string[]) {
  yield* lines;
}
const collect = async (lines: AsyncIterable<string>) => {
  const out: string[] = [];
  for await (const line of lines) out.push(line);
  return out;
};

const vocab: VocabEntry[] = ["我", "你", "是", "学生", "吗"].map((hanzi) => ({
  id: hanzi,
  hanzi,
  pinyin: "x",
  es: hanzi,
  lesson: "1",
}));
const lexicon = buildLexicon(vocab);
// Sentences of known words, whatever their length: how long a phrase must be is lexicon.ts's
// business (phrases.test.ts), and these fixtures are made of short ones (我是学生。).
const accept = (zh: string) => {
  const clean = cleanChinese(zh);
  return (clean && segment(clean, lexicon)?.join("")) || null;
};

describe("reading corpus files line by line (lines.ts)", () => {
  it("reads a .bz2 file", async () => {
    expect(await collect(bz2Lines(fixture("cmn_sentences.tsv.bz2")))).toEqual([
      "1\tcmn\t我是学生。",
      "2\tcmn\t我是老师。",
      "3\tcmn\t你是学生吗？",
    ]);
  });

  it("reads one file inside a zip, and says when it isn't there", async () => {
    const zip = fixture("OpenSubtitles.es-zh_CN.zip");
    expect(await zipEntries(zip)).toContain("OpenSubtitles.es-zh_CN.es");
    expect((await collect(zipLines(zip, "OpenSubtitles.es-zh_CN.es")))[0]).toBe("Soy estudiante.");
    await expect(collect(zipLines(zip, "nothing"))).rejects.toThrow("has no nothing");
  });
});

describe("Tatoeba", () => {
  it("keeps the sentences asked for and every translation they link to", async () => {
    const chinese = await readSentences(bz2Lines(fixture("cmn_sentences.tsv.bz2")), (text) => !!accept(text));
    expect([...chinese.keys()]).toEqual(["1", "3"]);
    const links = await readLinks(linesOf(["1\t20", "1\t10", "2\t30", "3\t40"]), chinese);
    expect(Object.fromEntries(links)).toEqual({ 1: ["20", "10"], 3: ["40"] });
  });

  it("picks the oldest translation, avoiding voseo in Spanish", () => {
    const texts = new Map([
      ["10", "Vos sos estudiante."],
      ["20", "Eres estudiante."],
      ["30", "You are a student."],
    ]);
    expect(pickTranslation(["20", "10"], texts, "es")).toBe("Eres estudiante.");
    expect(pickTranslation(["10"], texts, "es")).toBe("Vos sos estudiante.");
    expect(pickTranslation(["30", "99"], texts, "en")).toBe("You are a student.");
    expect(pickTranslation(["99"], texts, "en")).toBeUndefined();
  });
});

describe("Mnemosyne", () => {
  it("reads the records of the file", () => {
    const text =
      "english: I am a student.\nhsk: 1\nmandarin: 我是学生。\npinyin: wǒ shì xué shēng。\n--\nenglish: x\n--\n";
    expect(parseMnemosyne(text)).toEqual([{ zh: "我是学生。", en: "I am a student.", source: "mnemosyne" }]);
  });
});

describe("Wiktionary (kaikki.org)", () => {
  it("finds the page of a word", () => {
    expect(kaikkiUrl("我们")).toBe(
      `https://kaikki.org/dictionary/Chinese/meaning/${encodeURIComponent("我")}/${encodeURIComponent("我们")}/${encodeURIComponent("我们")}.jsonl`,
    );
    expect(kaikkiUrl("书")).toMatch(/\/%E4%B9%A6\/%E4%B9%A6\/%E4%B9%A6\.jsonl$/);
  });

  it("keeps whole Mandarin sentences in simplified characters and the redirects", () => {
    const example = (text: string, english: string, tags: string[], extra = {}) => ({
      type: "example",
      text,
      english,
      tags,
      ...extra,
    });
    const page = [
      JSON.stringify({ word: "书", redirects: ["書"], senses: [] }),
      JSON.stringify({
        word: "學生",
        senses: [
          {
            examples: [
              example("我是学生。", "I am a student.", ["Simplified-Chinese", "Pinyin"]),
              example("我是學生。", "I am a student.", ["Traditional-Chinese", "Pinyin"]),
              example("我系学生。", "I am a student.", ["Simplified-Chinese", "Cantonese", "Jyutping"]),
              example("你是学生吗？", "Are you a student?", ["Simplified-Chinese"], { raw_tags: ["Wugniu"] }),
              example("好学生", "good student", ["Simplified-Chinese"]),
              example("学生不学。", "Students don't study.", ["Simplified-Chinese"], { type: "quotation" }),
            ],
          },
        ],
      }),
    ].join("\n");
    expect(parseKaikki(page)).toEqual({
      examples: [{ zh: "我是学生。", en: "I am a student.", source: "wiktionary:學生" }],
      redirects: ["書"],
    });
    expect(isSentence("¿Who?")).toBe(true);
    expect(isSentence("to drive a car")).toBe(false);
  });
});

describe("OpenSubtitles (OPUS)", () => {
  it("knows where each corpus is", () => {
    expect(opusUrl(OPENSUBTITLES[0]!)).toBe(
      "https://object.pouta.csc.fi/OPUS-OpenSubtitles/v2024/moses/es-zh_CN.txt.zip",
    );
    expect(opusEntry(OPENSUBTITLES[1]!, "zh_CN")).toBe("OpenSubtitles.en-zh_CN.zh_CN");
  });

  it("reads a subtitle line as a sentence, but not a dialogue, a line cut short or one with notes", () => {
    expect(subtitleSentence("- 你好 我是学生")).toBe("你好，我是学生");
    expect(subtitleSentence("- 你好 - 你好")).toBeNull();
    expect(subtitleSentence("你是我…")).toBeNull();
    expect(subtitleSentence("你是我...")).toBeNull();
    expect(subtitleSentence("（西班牙语）你们好")).toBeNull();
    expect(subtitleSentence("[笑] 你好")).toBeNull();
    expect(subtitleSentence("上人")).toBeNull();
  });

  it("gives each matching line its most frequent usable translation, if it appears often enough", async () => {
    const zip = fixture("OpenSubtitles.es-zh_CN.zip");
    const matches = await matchingLines(zipLines(zip, "OpenSubtitles.es-zh_CN.zh_CN"), accept);
    // "是我" is too short for a subtitle (上人 isn't 上 + 人).
    expect(Object.fromEntries(matches)).toEqual({
      0: "我是学生。",
      2: "我是学生。",
      3: "我，是学生。",
      4: "我是学生。",
    });
    const es = () => zipLines(zip, "OpenSubtitles.es-zh_CN.es");
    expect(Object.fromEntries(await mostFrequentTranslations(es(), matches))).toEqual({
      "我是学生。": { text: "Soy estudiante.", count: 3 },
    });
    expect(Object.fromEntries(await mostFrequentTranslations(es(), matches, 1))).toEqual({
      "我是学生。": { text: "Soy estudiante.", count: 3 },
      "我，是学生。": { text: "Yo soy estudiante.", count: 1 },
    });
  });
});

describe("downloads with a cache (download.ts)", () => {
  const ok = (body: string) => new Response(body, { status: 200 });

  it("mirrors the URL in the cache folder", () => {
    expect(cachePath("/c", "https://example.org/a/%E4%B9%A6.jsonl")).toBe("/c/example.org/a/书.jsonl");
    expect(cachePath("/c", "https://example.org/../x?y=1")).toBe(
      `/c/example.org/x${encodeURIComponent("?y=1")}`,
    );
  });

  it("reuses a fresh copy and downloads a stale one again", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => ok("hola"));
    const { download, fetchText } = makeDownloader(tmp, fetchMock);
    const file = await download("https://example.org/a.txt");
    expect(readFileSync(file, "utf8")).toBe("hola");
    expect(await fetchText("https://example.org/a.txt")).toBe("hola");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const old = new Date(Date.now() - 3 * 86_400_000);
    utimesSync(file, old, old);
    await download("https://example.org/a.txt", { maxAgeDays: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await download("https://example.org/a.txt", { maxAgeDays: Infinity });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(statSync(file).mtimeMs).toBeGreaterThan(old.getTime());
  });

  it("retries a failed download, gives up after the last attempt and treats 404 as missing", async () => {
    const flaky = vi.fn().mockRejectedValueOnce(new Error("reset")).mockResolvedValueOnce(ok("bien"));
    const { download } = makeDownloader(tmp, flaky);
    expect(readFileSync(await download("https://example.org/b.txt", { attempts: 2 }), "utf8")).toBe("bien");

    const down = makeDownloader(tmp, vi.fn().mockResolvedValue(new Response("", { status: 503 })));
    await expect(down.download("https://example.org/c.txt", { attempts: 1 })).rejects.toThrow("HTTP 503");

    const missing = vi.fn().mockResolvedValue(new Response("", { status: 404 }));
    const gone = makeDownloader(tmp, missing);
    await expect(gone.download("https://example.org/d.txt")).rejects.toBeInstanceOf(NotFoundError);
    expect(await gone.fetchText("https://example.org/d.txt")).toBeNull();
    expect(missing).toHaveBeenCalledTimes(2); // no retries for a 404
  });
});

describe("the phrase files (files.ts)", () => {
  const phrase = {
    zh: ["我", "是", "学生", "。"],
    pinyin: "Wǒ shì xuéshēng.",
    es: "Soy estudiante.",
    source: "tatoeba:1",
  };

  it("writes one phrase per line, and only the files that change", () => {
    const text = phrasesFileText([phrase]);
    expect(text.split("\n")[4]).toBe(`    ${JSON.stringify(phrase)}`);
    expect(recordsOf(JSON.parse(text))).toEqual([phrase]);
    expect(phrasesFileText([])).toContain('"phrases": []');

    const data = join(tmp, "data");
    mkdirSync(join(data, "lección 1"), { recursive: true });
    expect(writePhraseFiles(data, new Map([["lección 1", [phrase]]]))).toEqual(["lección 1/phrases.json"]);
    expect(writePhraseFiles(data, new Map([["lección 1", [phrase]]]))).toEqual([]);
  });

  it("reads back what looks like a phrase, as candidates again", () => {
    expect(recordsOf({ phrases: [phrase, { zh: "我" }, null] })).toEqual([phrase]);
    expect(recordsOf(null)).toEqual([]);
    expect(asCandidates([phrase])).toEqual([
      { zh: "我是学生。", es: "Soy estudiante.", en: undefined, source: "tatoeba:1" },
    ]);
  });

  it("reads the blocklist without comments or punctuation", () => {
    const data = join(tmp, "blocklist");
    mkdirSync(data, { recursive: true });
    expect(readBlocklist(data)).toEqual(new Set());
    writeFileSync(
      join(data, "phrases-blocklist.txt"),
      "# comentario\n门口有个人。  # 门口\n\n你是哪国家？\n",
    );
    expect(readBlocklist(data)).toEqual(new Set(["门口有个人", "你是哪国家"]));
  });
});

describe("each source end to end, with its files served from fixtures/", () => {
  /** A context whose downloads are the fixture named like the end of the URL. */
  const context = (pages: Record<string, string | null> = {}): CollectContext => ({
    accept,
    words: ["我", "学生"],
    download: async (url) => {
      const name = url.split("/").at(-1)!;
      return fixture(name.endsWith(".txt.zip") ? `OpenSubtitles.${name.replace(".txt.zip", ".zip")}` : name);
    },
    fetchText: async (url) => (url in pages ? pages[url]! : null),
    log: () => {},
  });

  it("Tatoeba: the sentences of known words, with their translations", async () => {
    expect(await tatoeba.collect(context())).toEqual([
      { zh: "我是学生。", es: "Soy estudiante.", en: undefined, source: "tatoeba:1" },
      { zh: "你是学生吗？", es: undefined, en: "Are you a student?", source: "tatoeba:3" },
    ]);
  });

  it("Mnemosyne: the pairs of known words, or an error when the file is gone", async () => {
    const page =
      "english: I am a student.\nmandarin: 我是学生。\n--\nenglish: I am a teacher.\nmandarin: 我是老师。\n--\n";
    const ctx = context({
      "https://huggingface.co/datasets/swaption2009/20k-en-zh-translation-pinyin-hsk/resolve/83ae38cb544e836c9ff84a4666c17432b8b0d6f1/hsk_1_4.txt":
        page,
    });
    expect(await mnemosyne.collect(ctx)).toEqual([
      { zh: "我是学生。", en: "I am a student.", source: "mnemosyne" },
    ]);
    await expect(mnemosyne.collect(context())).rejects.toThrow("HTTP 404");
  });

  it("Wiktionary: each word's page, following its redirect once (a missing page is skipped)", async () => {
    const entry = (word: string, extra: object) => JSON.stringify({ word, ...extra });
    const examples = [
      { type: "example", text: "我是学生。", english: "I am a student.", tags: ["Simplified-Chinese"] },
    ];
    const ctx = context({
      [kaikkiUrl("学生")]: entry("学生", { redirects: ["學生"] }),
      [kaikkiUrl("學生")]: entry("學生", { redirects: ["学生"], senses: [{ examples }] }),
    });
    expect(await wiktionary.collect(ctx)).toEqual([
      { zh: "我是学生。", en: "I am a student.", source: "wiktionary:學生" },
    ]);
  });

  it("OpenSubtitles: the lines of known words of both corpora, with their translations", async () => {
    expect(await opensubtitles.collect(context())).toEqual([
      { zh: "我是学生。", es: "Soy estudiante.", source: "opensubtitles", score: 3 },
      { zh: "你是学生吗？", en: "Are you a student?", source: "opensubtitles", score: 3 },
    ]);
  });
});
