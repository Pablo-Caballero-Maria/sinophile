/**
 * Cleans a translation as the sources write it: subtitle markup ({\an8}, <i>…</i>), a speaker's
 * dash, backquotes used as quotes and stray spaces. Null when it can't be used: empty, a single
 * word, too long, a dialogue of two speakers on one line, cut short (ending in a comma: it goes on
 * in the next subtitle), in capitals (a title), garbled (UTF-8 read as Latin-1: «Â¿DÃ³nde?») or
 * with Chinese characters left in it.
 */

/** Longer ones don't fit a flashcard (and are rarely a translation of a short phrase). */
export const MAX_TRANSLATION = 160;
/** One word («Sí.», «No.», «Nada.») is a loose subtitle, not the translation of a sentence. */
export const MIN_TRANSLATION_WORDS = 2;

export function cleanTranslation(text: string): string | null {
  const clean = text
    .normalize("NFC")
    .replace(/\{\\[^}]*\}|<[^>]*>/g, "")
    .replace(/`/g, "'")
    .replace(/^\s*[-–—]\s*/, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean || clean.length > MAX_TRANSLATION) return null;
  if (/\p{Script=Han}|[<>{}[\]♪#|_*\\]/u.test(clean)) return null;
  if (/\s[-–—]\s/.test(clean) || /[,;:]$/.test(clean)) return null;
  if ((clean.match(/\p{L}+/gu)?.length ?? 0) < MIN_TRANSLATION_WORDS) return null;
  if (/[ÂÃ][\u0080-\u00BF]/u.test(clean) || (/\p{Lu}{4}/u.test(clean) && clean === clean.toUpperCase()))
    return null;
  return clean;
}
