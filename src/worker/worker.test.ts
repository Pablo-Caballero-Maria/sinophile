import { expose } from "comlink";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VOCAB } from "../lib/data/vocab";
import { createDataApi } from "./api";
import { connectDataWorker, dataWorker } from "./client";

const CEDICT = {
  entries: [
    ["你好", "ni3 hao3", "hello; hi"],
    ["电脑", "dian4 nao3", "computer"],
    ["电", "dian4", "electric; electricity"],
    ["脑", "nao3", "brain"],
    ["你", "ni3", "you"],
  ],
};

/** A fetchJson that serves CC-CEDICT (and counts how often it's asked for it). */
const serving = (files: Record<string, unknown>) =>
  vi.fn(async (url: string) => {
    if (!(url in files)) throw new Error(`${url}: HTTP 404`);
    return files[url];
  });

describe("data worker API", () => {
  it("downloads and indexes CC-CEDICT once, then searches, defines and segments with it", async () => {
    const fetchJson = serving({ "/data/cedict.json": CEDICT });
    const api = createDataApi(fetchJson);
    expect((await api.searchDictionary("hello"))[0]).toMatchObject({ hanzi: "你好", source: "cedict" });
    expect((await api.searchDictionary("dian4nao3"))[0]!.hanzi).toBe("电脑");
    expect(await api.define("电")).toEqual([
      { hanzi: "电", pinyin: "dian4", meaning: "electric; electricity", source: "cedict" },
    ]);
    expect(await api.define("猫")).toEqual([]);
    expect(await api.segment("你好电脑")).toEqual(["你好", "电脑"]);
    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it("knows the vocabulary's words when segmenting, besides CC-CEDICT's", async () => {
    const api = createDataApi(serving({ "/data/cedict.json": { entries: [] } }));
    const word = VOCAB.find((w) => [...w.hanzi].length === 2)!;
    expect(await api.segment(`${word.hanzi}。`)).toEqual([word.hanzi, "。"]);
  });

  it("rejects a dictionary of another shape, and downloads it again after a failure", async () => {
    const fetchJson = vi
      .fn()
      .mockRejectedValueOnce(new Error("HTTP 503"))
      .mockResolvedValueOnce({ entries: [["你好", 3]] })
      .mockResolvedValueOnce(CEDICT);
    const api = createDataApi(fetchJson);
    await expect(api.searchDictionary("hello")).rejects.toThrow("HTTP 503");
    await expect(api.searchDictionary("hello")).rejects.toThrow();
    expect(await api.searchDictionary("hello")).toHaveLength(1);
  });

  it("loads and checks the lessons' exercises and phrases", async () => {
    const api = createDataApi(serving({ "/data/exercises.json": {}, "/data/phrases.json": { nope: 1 } }));
    const exercises = await api.exercises();
    expect(exercises.file.words).toEqual({});
    expect(exercises.missing.length).toBeGreaterThan(0);
    expect((await api.phrases()).phrases).toEqual([]);
  });
});

describe("data worker through Comlink", () => {
  afterEach(() => connectDataWorker());

  /** One end of a MessageChannel plays the worker (as data.worker.ts does), the other the page. */
  function fakeWorker(fetchJson: (url: string) => Promise<unknown>) {
    const { port1, port2 } = new MessageChannel();
    expose(createDataApi(fetchJson), port1);
    connectDataWorker(() => port2);
    return () => (port1.close(), port2.close());
  }

  it("answers the page's calls with copies of the results", async () => {
    const close = fakeWorker(serving({ "/data/cedict.json": CEDICT }));
    const results = await dataWorker().searchDictionary("computer", 5);
    expect(results.map((e) => e.hanzi)).toEqual(["电脑"]);
    expect(await dataWorker().segment("电脑")).toEqual(["电脑"]);
    close();
  });

  it("turns the worker's errors into rejected promises", async () => {
    const close = fakeWorker(serving({}));
    await expect(dataWorker().define("你")).rejects.toThrow("HTTP 404");
    close();
  });
});
