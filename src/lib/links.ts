/**
 * Links to a word's page that know the way back. From the dictionary they carry where it was
 * (`volver`: its search and the word's row), and from another word's page, the words gone through
 * (`desde`), so that "Volver" goes back one by one; from anywhere else the page goes back to the
 * word's lesson.
 */

/** The dictionary as it was: its search, and the row of a word to scroll to. */
export function dictionaryHref({ q, id }: { q?: string; id?: string } = {}): string {
  const query = q ? `?${new URLSearchParams({ q }).toString()}` : "";
  return `/diccionario${query}${id ? `#${wordRowId(id)}` : ""}`;
}

/** The DOM id of a word's row in the dictionary. */
export const wordRowId = (id: string) => `palabra-${id}`;

/**
 * The page of a word: of the course, by its id, or of any other, by its hanzi (the ids are of plain
 * letters, digits, "-" and "_"). `through`: the words gone through before it, in order.
 */
function wordPage(word: string, through: string[], dictionary?: string | null): string {
  const params = new URLSearchParams(/^[\w-]+$/.test(word) ? { id: word } : { h: word });
  if (through.length) params.set("desde", through.join("."));
  if (dictionary) params.set("volver", dictionary);
  return `/palabra?${params.toString()}`;
}

/** The page of a word opened from the dictionary (`dictionary`: as it was) or from anywhere else. */
export const wordHref = (hanzi: string, id?: string, dictionary?: string): string =>
  wordPage(id ?? hanzi, [], dictionary);

/** What the address of a word's page says of the way back. The dictionary's comes from the URL: it may lead nowhere else. */
function wayBack(params: URLSearchParams): { through: string[]; dictionary: string | null } {
  const dictionary = params.get("volver");
  return {
    through: params.get("desde")?.split(".").filter(Boolean) ?? [],
    dictionary: dictionary && /^\/diccionario(?:[?#]|$)/.test(dictionary) ? dictionary : null,
  };
}

/** The page of a word opened from another's, the one with these `params`. */
export function nextWordHref(params: URLSearchParams, hanzi: string, id?: string): string {
  const { through, dictionary } = wayBack(params);
  const here = params.get("id") ?? params.get("h") ?? "";
  // A word of one character has a link to itself.
  if (here === id || here === hanzi) return wordPage(here, through, dictionary);
  return wordPage(id ?? hanzi, [...through, here], dictionary);
}

/** Where a word's page goes back to: the word before it or the dictionary; null if it wasn't opened there. */
export function wordBack(params: URLSearchParams): string | null {
  const { through, dictionary } = wayBack(params);
  const previous = through.pop();
  return previous ? wordPage(previous, through, dictionary) : dictionary;
}
