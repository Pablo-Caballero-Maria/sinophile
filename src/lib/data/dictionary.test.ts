import { afterEach, describe, expect, it, vi } from "vitest";
import type { DictionaryRequest } from "../../worker/dictionary.worker";
import { connectDictionary, definitionsOf, searchDictionary, type DictionaryWorker } from "./dictionary";

const entry = { hanzi: "你好", pinyin: "nǐhǎo", meaning: "hello", source: "cedict" as const };

/** A worker that answers with `reply`. */
function fake(reply: (request: DictionaryRequest) => object): DictionaryWorker {
  const worker: DictionaryWorker = {
    onmessage: null,
    onerror: null,
    postMessage: (request: DictionaryRequest) =>
      queueMicrotask(() =>
        worker.onmessage?.call(worker as Worker, { data: { id: request.id, ...reply(request) } } as MessageEvent),
      ),
  };
  return worker;
}

describe("the dictionary's worker", () => {
  afterEach(() => connectDictionary());

  it("answers searches and lookups, each to who asked", async () => {
    const create = vi.fn(() =>
      fake(({ search, define }) => ({ entries: [{ ...entry, meaning: search ?? `= ${define}` }] })),
    );
    connectDictionary(create);
    const answers = await Promise.all([
      searchDictionary("hello"),
      definitionsOf("你好").load(),
      searchDictionary("hi"),
    ]);
    expect(answers.map(([found]) => found!.meaning)).toEqual(["hello", "= 你好", "hi"]);
    expect(definitionsOf("你好").value).toHaveLength(1);
    expect(create).toHaveBeenCalledOnce();
  });

  it("turns its errors into rejected promises, and starts another if it dies", async () => {
    connectDictionary(() => fake(() => ({ error: "HTTP 404" })));
    await expect(searchDictionary("hello")).rejects.toThrow("HTTP 404");

    const dying: DictionaryWorker = { onmessage: null, onerror: null, postMessage: () => {} };
    const create = vi.fn(() => (create.mock.calls.length === 1 ? dying : fake(() => ({ entries: [entry] }))));
    connectDictionary(create);
    const lost = searchDictionary("hello");
    dying.onerror?.call(dying as Worker, new Event("error") as ErrorEvent);
    await expect(lost).rejects.toThrow();
    expect(await searchDictionary("hello")).toEqual([entry]);
  });
});
