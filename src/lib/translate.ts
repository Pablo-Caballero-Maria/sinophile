"use client";
/**
 * The Spanish translation of a word that isn't in the course (CC-CEDICT only has it in English),
 * through public, key-less endpoints: Google's (primary) with MyMemory as fallback. Results are
 * sanity-checked: Spanish must not contain hanzi.
 */
import { queryOptions } from "@tanstack/react-query";
import { hasHan } from "./text";
import { TRANSLATION_HOSTS } from "./translation-hosts";
import { z } from "./zod";

/** Google's answer: [[[translated piece, original piece, …], …], …]. Only the pieces are read. */
const googleSchema = z.tuple([z.array(z.tuple([z.string()]).rest(z.unknown()))]).rest(z.unknown());

const myMemorySchema = z.object({
  responseStatus: z.union([z.number(), z.string()]),
  responseData: z.object({ translatedText: z.string().optional() }).optional(),
});

async function google(hanzi: string): Promise<string> {
  const url = `${TRANSLATION_HOSTS[0]}/translate_a/single?client=gtx&dt=t&sl=zh-CN&tl=es&q=${encodeURIComponent(hanzi)}`;
  const [pieces] = googleSchema.parse(await (await fetch(url)).json());
  return pieces.map((piece) => piece[0]).join("");
}

async function myMemory(hanzi: string): Promise<string> {
  const url = `${TRANSLATION_HOSTS[1]}/get?q=${encodeURIComponent(hanzi)}&langpair=zh-CN|es`;
  const data = myMemorySchema.parse(await (await fetch(url)).json());
  const out = data.responseData?.translatedText;
  if (Number(data.responseStatus) !== 200 || !out || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out))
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
export const spanishQuery = (hanzi: string) =>
  queryOptions({
    queryKey: ["translation", hanzi],
    queryFn: () => toSpanish(hanzi),
    retry: false,
  });
