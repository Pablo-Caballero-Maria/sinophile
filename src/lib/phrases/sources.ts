/**
 * The corpora real phrases come from (scripts/build-phrases.ts collects them, the app credits them).
 * A phrase's `source` is a source id, optionally followed by ":" and a reference inside it: the
 * sentence number on Tatoeba, the headword on Wiktionary ("tatoeba:12345", "wiktionary:朋友").
 *
 * No imports: also loaded directly by the Node build scripts.
 */

export type PhraseSourceId = "tatoeba" | "wiktionary" | "mnemosyne" | "opensubtitles";

export interface PhraseSource {
  label: string;
  /** Licence of the sentences, as the source states it. */
  license: string;
  /** The source's page. */
  home: string;
  /** Page of one sentence, from its reference. */
  page?: (ref: string) => string;
}

export const PHRASE_SOURCES: Record<PhraseSourceId, PhraseSource> = {
  tatoeba: {
    label: "Tatoeba",
    license: "CC BY 2.0 FR",
    home: "https://tatoeba.org",
    page: (ref) => `https://tatoeba.org/es/sentences/show/${encodeURIComponent(ref)}`,
  },
  wiktionary: {
    label: "Wiktionary",
    license: "CC BY-SA 4.0",
    home: "https://en.wiktionary.org",
    page: (ref) => `https://en.wiktionary.org/wiki/${encodeURIComponent(ref)}#Chinese`,
  },
  mnemosyne: {
    label: "Mnemosyne · 20 000 frases",
    license: "sin licencia explícita (ejemplos de dict.cn)",
    home: "https://mnemosyne-proj.org/cards/20000-chinese-sentences-translations-and-pinyin",
  },
  // OPUS asks for a link to opensubtitles.org wherever its subtitles are used (and to cite
  // P. Lison and J. Tiedemann, 2016, «OpenSubtitles2016», LREC 2016).
  opensubtitles: {
    label: "OpenSubtitles",
    license: "sin licencia explícita (subtítulos de opensubtitles.org, alineados por OPUS)",
    home: "https://www.opensubtitles.org",
  },
};

export const isPhraseSource = (id: string): id is PhraseSourceId => Object.hasOwn(PHRASE_SOURCES, id);

/** "tatoeba:12345" → its source and reference; null for an unknown source. */
export function parseSource(source: string): { id: PhraseSourceId; ref?: string } | null {
  const at = source.indexOf(":");
  const id = at < 0 ? source : source.slice(0, at);
  const ref = at < 0 ? undefined : source.slice(at + 1) || undefined;
  return isPhraseSource(id) ? { id, ref } : null;
}

/** What the app shows to credit a phrase: the source's name and a link to the sentence (or the source). */
export function sourceCredit(source: string): { label: string; href: string; license: string } | null {
  const parsed = parseSource(source);
  if (!parsed) return null;
  const { label, license, home, page } = PHRASE_SOURCES[parsed.id];
  return { label, license, href: parsed.ref && page ? page(parsed.ref) : home };
}
