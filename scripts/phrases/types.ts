/** What the phrase sources give and need (scripts/phrases/sources/, used by scripts/build-phrases.ts). */
import type { PhraseSourceId } from "../../src/lib/phrases/sources.ts";

/** A sentence pair as a source has it, before it is checked against the vocabulary. */
export interface Candidate {
  /** The Chinese sentence (simplified), as the source writes it. */
  zh: string;
  es?: string;
  en?: string;
  /** Source id, with the reference of the sentence inside it ("tatoeba:12345"). */
  source: string;
  /**
   * How sure the source is of the pair, compared with its other pairs (OpenSubtitles: the times it
   * appears). When a lesson has too many phrases, the higher scores of a source are kept first.
   */
  score?: number;
}

export interface CollectContext {
  /**
   * The sentence cleaned up (lexicon.ts, cleanChinese) when it only uses known words, else null.
   * Cheap enough to run on every line of a corpus.
   */
  accept(zh: string): string | null;
  /** The hanzi of every vocabulary word (Wiktionary looks each one up). */
  words: readonly string[];
  /** Downloads a file into the cache (or reuses it) and returns its path; see download.ts. */
  download(url: string, options?: { maxAgeDays?: number }): Promise<string>;
  /** A small text file, cached like `download`; null when it doesn't exist (HTTP 404). */
  fetchText(url: string, options?: { maxAgeDays?: number }): Promise<string | null>;
  log(message: string): void;
}

export interface PhraseCollector {
  id: PhraseSourceId;
  /** What it downloads, for the logs. */
  description: string;
  collect(ctx: CollectContext): Promise<Candidate[]>;
}
