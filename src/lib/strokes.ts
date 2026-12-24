/**
 * Stroke-order data (Make Me a Hanzi / hanzi-writer-data, Arphic Public License). The characters of
 * the words and their examples come together in one file (data/packs.ts); any other (dictionary
 * lookups) from the jsDelivr CDN, whose answer is checked before it's used.
 */
import { download, PACK_URLS } from "./data/content.ts";
import type { PackedStrokes } from "./data/packs.ts";
import { resource, resourceFamily, type Resource } from "./resource.ts";
import { STROKES_CDN } from "./strokes-cdn.ts";

export interface StrokeData {
  /** SVG outline path per stroke, in a 1024 box with y pointing up (offset 900). */
  strokes: string[];
  /** Centre line per stroke: [[x, y], …] in the same coordinates. */
  medians: number[][][];
  /** Which strokes are the radical's (not known for every character). */
  radical?: number[];
}

/** The strokes of every character of the course: a line each, read only when it's drawn. */
export const strokesPack = resource(async (): Promise<ReadonlyMap<string, string>> => {
  const [chars, ...lines] = (await (await download(PACK_URLS.strokes)).text()).split("\n");
  return new Map([...chars!].map((char, i) => [char, lines[i]!]));
});

const isPath = (value: unknown): value is string => typeof value === "string";
const isLine = (value: unknown): value is number[][] =>
  Array.isArray(value) &&
  value.every((p) => Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number");

function check(raw: unknown): StrokeData {
  const { strokes, medians, radStrokes } = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(strokes) || !strokes.length || !strokes.every(isPath)) throw new Error("strokes");
  if (!Array.isArray(medians) || !medians.every(isLine)) throw new Error("medians");
  const radical = Array.isArray(radStrokes) ? radStrokes.filter((i) => typeof i === "number") : undefined;
  return { strokes, medians, radical };
}

const read = (line: string): StrokeData => {
  const [strokes, medians, radical] = JSON.parse(line) as PackedStrokes;
  return { strokes, medians, radical };
};

const family = resourceFamily(async (char) => {
  const line = (await strokesPack.load().catch(() => null))?.get(char);
  if (line) return read(line);
  return check(await (await download(`${STROKES_CDN}/${encodeURIComponent(char)}.json`)).json());
});

/** A character's strokes: there at once when its file already is. */
export function strokesOf(char: string): Resource<StrokeData> {
  const one = family(char);
  if (one.value === undefined) {
    const line = strokesPack.value?.get(char);
    if (line) one.value = read(line);
  }
  return one;
}

export const loadStrokes = (char: string): Promise<StrokeData> => {
  const one = strokesOf(char);
  return one.value ? Promise.resolve(one.value) : one.load();
};

/** SVG transform that maps the data's coordinates to a 0..1024 screen box. */
export const STROKE_TRANSFORM = "scale(1, -1) translate(0, -900)";
