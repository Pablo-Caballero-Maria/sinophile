/**
 * Cleans a translation as the sources write it: subtitle markup ({\an8}, <i>…</i>), a speaker's
 * dash, backquotes used as quotes and stray spaces. Null when it can't be used: empty, too long, a
 * dialogue of two speakers on one line, cut short (ending in a comma: it goes on in the next
 * subtitle) or with Chinese characters left in it.
 */

/** Longer ones don't fit a flashcard (and are rarely a translation of a short phrase). */
export const MAX_TRANSLATION = 160;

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
  if (!/\p{L}/u.test(clean)) return null;
  return clean;
}
