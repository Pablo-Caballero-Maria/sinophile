/**
 * Reads big corpus files line by line without loading them whole: plain text, bzip2 (Tatoeba's
 * exports) and one file inside a zip (OPUS's corpora).
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import type { Readable } from "node:stream";
import bz2 from "unbzip2-stream";
import yauzl from "yauzl";

/** The lines of a stream (without their line break). */
export async function* streamLines(stream: Readable): AsyncGenerator<string> {
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    yield* lines;
  } finally {
    lines.close();
    stream.destroy();
  }
}

/** The lines of a .bz2 file. */
export function bz2Lines(file: string): AsyncGenerator<string> {
  const source = createReadStream(file);
  const text = source.pipe(bz2());
  source.on("error", (error) => text.destroy(error));
  return streamLines(text as unknown as Readable);
}

/** The names of the files inside a zip. */
export async function zipEntries(file: string): Promise<string[]> {
  const zip = await yauzl.openPromise(file, { autoClose: false });
  try {
    const names: string[] = [];
    for await (const entry of zip.eachEntry()) names.push(entry.fileName);
    return names;
  } finally {
    zip.close();
  }
}

/** The lines of the file `name` inside a zip. */
export async function* zipLines(file: string, name: string): AsyncGenerator<string> {
  const zip = await yauzl.openPromise(file, { autoClose: false });
  try {
    for await (const entry of zip.eachEntry()) {
      if (entry.fileName !== name) continue;
      yield* streamLines(await zip.openReadStreamPromise(entry));
      return;
    }
    throw new Error(`${file} has no ${name}`);
  } finally {
    zip.close();
  }
}
