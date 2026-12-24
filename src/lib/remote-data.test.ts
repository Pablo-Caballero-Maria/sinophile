import { afterEach, describe, expect, it, vi } from "vitest";
import { resource, resourceFamily } from "./resource";
import { STROKES_CDN } from "./strokes-cdn";
import { loadStrokes, strokesOf } from "./strokes";
import { toSpanish } from "./translate";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => vi.unstubAllGlobals());

describe("data asked for once", () => {
  it("keeps what was loaded, tells who listens and tries again after a failure", async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("HTTP 503")).mockResolvedValueOnce("words");
    const words = resource<string>(fetcher);
    const listener = vi.fn();
    words.subscribe(listener);
    await expect(words.load()).rejects.toThrow("HTTP 503");
    expect(words.error?.message).toBe("HTTP 503");
    await Promise.all([words.load(), words.load()]);
    expect(words).toMatchObject({ value: "words", error: undefined });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("has one of each kind per key", async () => {
    const fetcher = vi.fn(async (key: string) => key.toUpperCase());
    const family = resourceFamily(fetcher);
    expect(await family("a").load()).toBe("A");
    expect(family("a").value).toBe("A");
    expect(family("b").value).toBeUndefined();
    expect(fetcher).toHaveBeenCalledOnce();
  });
});

describe("data from other sites, checked", () => {
  it("takes strokes from this site, or else from the CDN", async () => {
    const strokes = {
      strokes: ["M 0 0 L 1 1"],
      medians: [
        [
          [0, 0],
          [1, 1],
        ],
      ],
    };
    const pack = `好\n${JSON.stringify([strokes.strokes, strokes.medians, [0]])}`;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(pack))
      .mockResolvedValueOnce(json({ ...strokes, radStrokes: [0] }))
      .mockResolvedValueOnce(json({ strokes: [], medians: [] }));
    vi.stubGlobal("fetch", fetchMock);
    // With the strokes of the radical, which are drawn in red.
    expect(await loadStrokes("好")).toEqual({ ...strokes, radical: [0] });
    expect(await loadStrokes("雨")).toEqual({ ...strokes, radical: [0] });
    await expect(loadStrokes("坏")).rejects.toThrow("strokes");
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      "/data/strokes.txt",
      `${STROKES_CDN}/${encodeURIComponent("雨")}.json`,
      `${STROKES_CDN}/${encodeURIComponent("坏")}.json`,
    ]);
    expect(strokesOf("好").value).toEqual({ ...strokes, radical: [0] });
  });

  it("translates with Google, or MyMemory when Google's answer isn't usable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json([[["hola", "你好"]], null, "zh-CN"])));
    expect(await toSpanish("你好")).toBe("hola");

    const fallback = vi
      .fn()
      .mockResolvedValueOnce(json({ unexpected: true }))
      .mockResolvedValueOnce(json({ responseStatus: 200, responseData: { translatedText: "hola" } }));
    vi.stubGlobal("fetch", fallback);
    expect(await toSpanish("你好")).toBe("hola");
    expect(String(fallback.mock.calls[1]![0])).toContain("api.mymemory.translated.net");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(null)));
    await expect(toSpanish("你好")).rejects.toThrow("No se pudo traducir");
  });
});
