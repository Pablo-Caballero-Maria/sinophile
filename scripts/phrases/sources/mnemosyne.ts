/**
 * Mnemosyne's "20,000+ Chinese sentences with translations and pinyin" (Brian Vaughan, sample
 * sentences of dict.cn for the words of HSK 1-4), from its copy on Hugging Face pinned to one
 * commit, so it only changes on purpose. English translations only. Records look like:
 *
 *   english: A black swan is rare.
 *   hsk: 1
 *   mandarin: 黑天鹅很稀有。
 *   pinyin: Hēi tiān é hěn xī yǒu。
 *   --
 *
 * (Its pinyin is machine-made and often wrong, so it isn't used: build-phrases.ts writes its own.)
 */
import type { Candidate, PhraseCollector } from "../types.ts";

const COMMIT = "83ae38cb544e836c9ff84a4666c17432b8b0d6f1";
const SOURCE_URL = `https://huggingface.co/datasets/swaption2009/20k-en-zh-translation-pinyin-hsk/resolve/${COMMIT}/hsk_1_4.txt`;

/** The Chinese-English pairs of the file. */
export function parseMnemosyne(text: string): Candidate[] {
  return text.split(/^--\s*$/m).flatMap((record) => {
    const field = (name: string) => record.match(new RegExp(`^${name}:(.*)$`, "m"))?.[1]?.trim();
    const zh = field("mandarin");
    const en = field("english");
    return zh && en ? [{ zh, en, source: "mnemosyne" }] : [];
  });
}

export const mnemosyne: PhraseCollector = {
  id: "mnemosyne",
  description: "Mnemosyne «20,000 Chinese sentences» (HSK 1-4), con traducción al inglés",
  async collect(ctx) {
    const text = await ctx.fetchText(SOURCE_URL, { maxAgeDays: Infinity });
    if (text === null) throw new Error(`${SOURCE_URL}: HTTP 404`);
    return parseMnemosyne(text).filter((c) => ctx.accept(c.zh));
  },
};
