/**
 * The usage examples of the English Wiktionary (CC BY-SA 4.0), through kaikki.org's extraction:
 * the page of each vocabulary word (https://kaikki.org/dictionary/Chinese/meaning/我/我们/我们.jsonl),
 * one JSON object per line and sense. Simplified-Chinese words are often just a redirect to their
 * traditional headword (书 → 書), whose page has the examples, so redirects are followed once.
 *
 * Only Mandarin examples in simplified characters are kept: not quotations of classical texts, nor
 * the Cantonese, Wu or Min ones (tagged with their romanisation: Jyutping, Wugniu…). And only whole
 * sentences: many examples are compounds or collocations ("门口: doorway", "开车: to drive a car"),
 * which split into vocabulary words that don't mean the same (门 + 口, the classifier).
 */
import type { Candidate, PhraseCollector } from "../types.ts";

const BASE = "https://kaikki.org/dictionary/Chinese/meaning";
/** Tags a Mandarin example in simplified characters may have. */
const MANDARIN_TAGS = new Set(["Simplified-Chinese", "Pinyin"]);
const CONCURRENCY = 4;

/** kaikki's page of a word: by its first character and its first two. */
export function kaikkiUrl(word: string): string {
  const chars = [...word];
  const parts = [chars[0]!, chars.slice(0, 2).join(""), word].map(encodeURIComponent);
  return `${BASE}/${parts.join("/")}.jsonl`;
}

interface KaikkiExample {
  type?: string;
  text?: string;
  english?: string;
  translation?: string;
  tags?: string[];
  raw_tags?: string[];
}

interface KaikkiEntry {
  word?: string;
  redirects?: string[];
  senses?: { examples?: KaikkiExample[] }[];
}

/** "I live in China." but not "doorway" nor "to drive a car". */
export const isSentence = (translation: string): boolean =>
  /^["'¿¡]?\p{Lu}/u.test(translation) && /[.?!]["']?$/.test(translation.trim());

const isMandarinExample = (e: KaikkiExample) =>
  e.type === "example" &&
  !e.raw_tags?.length &&
  !!e.tags?.includes("Simplified-Chinese") &&
  e.tags.every((tag) => MANDARIN_TAGS.has(tag));

/** The Mandarin examples of a page and the headwords it redirects to. */
export function parseKaikki(jsonl: string): { examples: Candidate[]; redirects: string[] } {
  const examples: Candidate[] = [];
  const redirects: string[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line) as KaikkiEntry;
    redirects.push(...(entry.redirects ?? []));
    for (const example of (entry.senses ?? []).flatMap((s) => s.examples ?? [])) {
      const en = example.english ?? example.translation;
      if (isMandarinExample(example) && example.text && en && isSentence(en))
        examples.push({ zh: example.text, en, source: `wiktionary:${entry.word ?? ""}` });
    }
  }
  return { examples, redirects: [...new Set(redirects)] };
}

/** Runs `task` on every item, `limit` at a time. */
async function eachLimit<T>(items: readonly T[], limit: number, task: (item: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) await task(items[next++]!);
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

export const wiktionary: PhraseCollector = {
  id: "wiktionary",
  description: "Wiktionary (vía kaikki.org): ejemplos de uso de cada palabra, con traducción al inglés",
  async collect(ctx) {
    const visited = new Set<string>();
    const found: Candidate[] = [];
    const visit = async (word: string, followRedirects: boolean): Promise<void> => {
      if (visited.has(word)) return;
      visited.add(word);
      const page = await ctx.fetchText(kaikkiUrl(word), { maxAgeDays: 7 });
      if (page === null) return; // a word Wiktionary doesn't have
      const { examples, redirects } = parseKaikki(page);
      found.push(...examples.filter((c) => ctx.accept(c.zh)));
      if (followRedirects) for (const target of redirects) await visit(target, false);
    };
    await eachLimit(ctx.words, CONCURRENCY, (word) => visit(word, true));
    return found;
  },
};
