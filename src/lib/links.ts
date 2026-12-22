/**
 * Links to a word's page that know the way back. From the dictionary they carry where it was
 * (`volver`: its search and the word's row), so that "Volver" returns there; from anywhere
 * else the page goes back to the word's lesson.
 */

/** The dictionary as it was: its search, and the row of a word to scroll to. */
export function dictionaryHref({ q, id }: { q?: string; id?: string } = {}): string {
  const query = q ? `?${new URLSearchParams({ q }).toString()}` : "";
  return `/diccionario${query}${id ? `#${wordRowId(id)}` : ""}`;
}

/** The DOM id of a word's row in the dictionary. */
export const wordRowId = (id: string) => `palabra-${id}`;

/** The page of a word of the course (by its id) or of any other (by its hanzi); `back`: see dictionaryBack. */
export function wordHref(hanzi: string, id?: string, back?: string | null): string {
  const params = new URLSearchParams(id ? { id } : { h: hanzi });
  if (back) params.set("volver", back);
  return `/palabra?${params.toString()}`;
}

/** The `volver` of a word's page, only if it leads to the dictionary: it comes from the URL. */
export const dictionaryBack = (volver: string | null): string | null =>
  volver && /^\/diccionario(?:[?#]|$)/.test(volver) ? volver : null;
