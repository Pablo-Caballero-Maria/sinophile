/**
 * The Spanish translation of a word that isn't in the course (CC-CEDICT only has it in English),
 * through public, key-less endpoints: Google's (primary) with MyMemory as fallback. Results are
 * sanity-checked: Spanish must not contain hanzi.
 */
import { resourceFamily } from "./resource.ts";
import { hasHan } from "./text.ts";
import { TRANSLATION_HOSTS } from "./translation-hosts.ts";

/** What a provider answers, whatever it is: read with care. */
type Answer = Record<string | number, unknown> | null | undefined;
const ask = async (url: string): Promise<Answer> => (await fetch(url)).json() as Promise<Answer>;

async function google(hanzi: string): Promise<string> {
  const url = `${TRANSLATION_HOSTS[0]}/translate_a/single?client=gtx&dt=t&sl=zh-CN&tl=es&q=${encodeURIComponent(hanzi)}`;
  // [[[translated piece, original piece, …], …], …]
  const pieces = (await ask(url))?.[0];
  if (!Array.isArray(pieces) || !pieces.every((piece) => typeof (piece as Answer)?.[0] === "string"))
    throw new Error("google");
  return pieces.map((piece: [string]) => piece[0]).join("");
}

async function myMemory(hanzi: string): Promise<string> {
  const url = `${TRANSLATION_HOSTS[1]}/get?q=${encodeURIComponent(hanzi)}&langpair=zh-CN|es`;
  const data = await ask(url);
  const out = (data?.responseData as Answer)?.translatedText;
  if (
    Number(data?.responseStatus) !== 200 ||
    typeof out !== "string" ||
    !out ||
    /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)
  )
    throw new Error("mymemory");
  return out;
}

export async function toSpanish(hanzi: string): Promise<string> {
  for (const provider of [google, myMemory]) {
    try {
      const out = await provider(hanzi);
      if (out.trim() && !hasHan(out)) return out;
    } catch {
      /* try the next provider */
    }
  }
  throw new Error("No se pudo traducir (¿sin conexión?). Inténtalo más tarde.");
}

/** Asked once per word, then kept for the visit. */
export const spanishOf = resourceFamily(toSpanish);
