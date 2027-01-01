/**
 * The addresses of the words' pages and the way back from them. A word has a single address, wherever
 * it's opened from: the way gone through to it, that «Volver» undoes page by page, is kept with the
 * entry of the browser's history (router.ts) and never in a link. With it in the links, each page led to
 * others that were new, without end, and the search engines' crawlers asked for them all.
 */

/** The dictionary, with what's being searched. */
export const dictionaryHref = (q?: string): string =>
  `/diccionario${q ? `?${new URLSearchParams({ q }).toString()}` : ""}`;

/** The DOM id of a word's row in the dictionary. */
export const wordRowId = (id: string) => `palabra-${id}`;

/** The page of a word: of the course, by its id, or of any other, by its hanzi. */
export const wordHref = (hanzi: string, id?: string): string =>
  `/palabra?${new URLSearchParams(id ? { id } : { h: hanzi }).toString()}`;

/** The pages gone through to one, in order: «Volver» goes to the last. */
export type Way = readonly string[];

const parts = (address: string) => {
  const { pathname, searchParams } = new URL(address, "https://sinophile");
  return { path: pathname.replace(/\/$/, ""), params: searchParams };
};

/**
 * The way to the page at `address`, from the one at `here` and the `way` to it (`back`: with «Volver»).
 * Only the words' pages have one, made of the words before them and of the dictionary as it was, if
 * it all started there. From anywhere else they go back to the word's lesson.
 */
export function wayTo(address: string, here: string, way: Way, back = false): Way {
  const { path, params } = parts(address);
  if (path !== "/palabra") return [];
  if (back) return way.slice(0, -1);
  if (address === here) return way;
  const from = parts(here).path;
  if (from === "/palabra") return [...way, here];
  const id = params.get("id");
  // The row is for when the dictionary isn't in the document any more.
  if (from === "/diccionario") return [id ? `${here}#${wordRowId(id)}` : here];
  return [];
}
