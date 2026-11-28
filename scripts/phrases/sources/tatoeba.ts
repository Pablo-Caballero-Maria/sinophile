/**
 * Tatoeba (https://tatoeba.org, CC BY 2.0 FR): its daily per-language exports. The Chinese
 * sentences (cmn) that only use known words, with their direct translations into Spanish and
 * English. When there are several, the oldest one, but for Spanish the oldest of Spain's (the
 * learner's): "Vos sos español" gives way to "Eres español".
 *
 *   cmn/cmn_sentences.tsv.bz2      id \t cmn \t text          (≈1 MB)
 *   cmn/cmn-spa_links.tsv.bz2      cmn id \t spa id           (and cmn-eng)
 *   spa/spa_sentences.tsv.bz2      id \t spa \t text          (≈6 MB; eng ≈25 MB)
 */
import { bz2Lines } from "../lines.ts";
import type { Candidate, PhraseCollector } from "../types.ts";

const EXPORTS = "https://downloads.tatoeba.org/exports/per_language";
const LANGUAGES = [
  ["es", "spa"],
  ["en", "eng"],
] as const;

/** The sentences of an export (id → text) that `keep` wants. */
export async function readSentences(
  lines: AsyncIterable<string>,
  keep: (text: string, id: string) => boolean,
): Promise<Map<string, string>> {
  const sentences = new Map<string, string>();
  for await (const line of lines) {
    const [id, , text] = line.split("\t");
    if (id && text && keep(text, id)) sentences.set(id, text);
  }
  return sentences;
}

/** The translations each sentence of `from` links to, by id. */
export async function readLinks(
  lines: AsyncIterable<string>,
  from: ReadonlyMap<string, unknown>,
): Promise<Map<string, string[]>> {
  const links = new Map<string, string[]>();
  for await (const line of lines) {
    const [source, target] = line.split("\t");
    if (!source || !target || !from.has(source)) continue;
    links.set(source, [...(links.get(source) ?? []), target]);
  }
  return links;
}

/** Voseo (Argentina, Uruguay…): the learner studies the Spanish of Spain. */
const VOSEO = /\b(vos|sos|tenés|querés|podés|sabés|hablás|vivís)\b/i;

/** The translation to keep among several (by id): the oldest, avoiding voseo in Spanish. */
export function pickTranslation(
  ids: readonly string[],
  texts: ReadonlyMap<string, string>,
  lang: "es" | "en",
): string | undefined {
  const found = ids.filter((id) => texts.has(id)).sort((a, b) => Number(a) - Number(b));
  const preferred = lang === "es" ? found.find((id) => !VOSEO.test(texts.get(id)!)) : undefined;
  const id = preferred ?? found[0];
  return id === undefined ? undefined : texts.get(id);
}

export const tatoeba: PhraseCollector = {
  id: "tatoeba",
  description: "Tatoeba: frases en chino con sus traducciones al español y al inglés",
  async collect(ctx) {
    const lines = async (path: string) => bz2Lines(await ctx.download(`${EXPORTS}/${path}`));
    const chinese = await readSentences(await lines("cmn/cmn_sentences.tsv.bz2"), (t) => !!ctx.accept(t));
    const translated = { es: new Map<string, string>(), en: new Map<string, string>() };
    for (const [lang, code] of LANGUAGES) {
      const links = await readLinks(await lines(`cmn/cmn-${code}_links.tsv.bz2`), chinese);
      const wanted = new Set([...links.values()].flat());
      const texts = await readSentences(await lines(`${code}/${code}_sentences.tsv.bz2`), (_, id) =>
        wanted.has(id),
      );
      for (const [id, targets] of links) {
        const text = pickTranslation(targets, texts, lang);
        if (text) translated[lang].set(id, text);
      }
    }
    return [...chinese].flatMap(([id, zh]): Candidate[] => {
      const es = translated.es.get(id);
      const en = translated.en.get(id);
      return es || en ? [{ zh, es, en, source: `tatoeba:${id}` }] : [];
    });
  },
};
