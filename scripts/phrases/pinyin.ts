/**
 * The pinyin of a phrase, written like the curated sentences of exercises.json ("Bú shì, wǒ shì
 * xuéshēng."): each word with the pinyin of its vocab.json entry (the learner's own, neutral tones
 * included), 一 and 不 with their tone changes (yí gè, bú shì, from pinyin-pro, which reads them in
 * context: 十一 and 一月一日 keep yī), Latin punctuation and a capital at the start of each sentence.
 */
import { pinyin as pinyinPro } from "pinyin-pro";
import type { Lexicon } from "./lexicon.ts";
import { PUNCTUATION } from "./lexicon.ts";

const LATIN: Record<string, string> = {
  "，": ",",
  "、": ",",
  "。": ".",
  "！": "!",
  "？": "?",
  "：": ":",
  "；": ";",
  "…": "…",
  "“": '"',
  "”": '"',
  "‘": "'",
  "’": "'",
  "《": '"',
  "》": '"',
  "（": "(",
  "）": ")",
};
const OPENING = new Set("“‘《（");
/** Words whose tone depends on the next syllable. */
const SANDHI = new Set(["一", "不"]);

const capitalize = (text: string) => text.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export function phrasePinyin(tokens: readonly string[], lexicon: Lexicon): string {
  const inContext = pinyinPro(tokens.join(""), { type: "array" });
  let out = "";
  let at = 0; // index of the token's first character in the sentence
  let spaceBefore = false;
  let sentenceStart = true;
  for (const token of tokens) {
    if (PUNCTUATION.has(token)) {
      const mark = LATIN[token] ?? token;
      if (OPENING.has(token)) {
        out += (out ? " " : "") + mark;
        spaceBefore = false;
      } else {
        out += mark;
        spaceBefore = true;
        if ("。！？".includes(token)) sentenceStart = true;
      }
    } else {
      const word = lexicon.words.get(token);
      if (!word) throw new Error(`«${token}» is not a word of the vocabulary`);
      const syllables = SANDHI.has(token) ? inContext[at]! : word.pinyin;
      out += (spaceBefore ? " " : "") + (sentenceStart ? capitalize(syllables) : syllables);
      spaceBefore = true;
      sentenceStart = false;
    }
    at += [...token].length;
  }
  return out;
}
