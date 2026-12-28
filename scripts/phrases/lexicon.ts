/**
 * Which sentences only use known words: the vocabulary as a lexicon, the clean-up of a sentence as
 * the sources write it (half-width punctuation, missing final stop…) and its segmentation into
 * vocabulary words. A sentence is accepted when it can be covered entirely by vocabulary words
 * (with the fewest words, so 中国人 is one word and not 中国 + 人) plus punctuation.
 */
import type { VocabEntry } from "../../src/lib/types.ts";

export interface Lexicon {
  /** Vocabulary words by hanzi (the first entry wins when two share it). */
  words: ReadonlyMap<string, VocabEntry>;
  /** Every character of the vocabulary, for the quick check of each line. */
  chars: ReadonlySet<string>;
  /** Length of the longest word, in characters. */
  maxLength: number;
}

/** Punctuation a phrase may have; anything else (Latin letters, digits, symbols) rules it out. */
export const PUNCTUATION: ReadonlySet<string> = new Set("，。！？、：；“”‘’《》（）…");
/** Punctuation that can end a phrase. */
const FINAL = new Set("。！？…”’）");
/** Punctuation that can open one. */
const OPENING = new Set("“‘《（");
/** Half-width and other variants, as Chinese punctuation. */
const FULL_WIDTH: Record<string, string> = {
  ",": "，",
  "﹐": "，",
  ".": "。",
  "．": "。",
  "?": "？",
  "!": "！",
  ":": "：",
  ";": "；",
  "(": "（",
  ")": "）",
  "「": "“",
  "」": "”",
  "『": "“",
  "』": "”",
};
/**
 * Fewer different words, or fewer characters, is a reply rather than a sentence worth practising:
 * subtitles have thousands of 是的，行。, 我是。 and 是我。, which would fill the practice.
 */
export const MIN_WORDS = 3;
export const MIN_CHARS = 6;
/** More characters makes a flashcard hard to read. */
export const MAX_CHARS = 24;

const HAN = /\p{Script=Han}/u;

export function buildLexicon(vocab: readonly VocabEntry[]): Lexicon {
  const words = new Map<string, VocabEntry>();
  for (const word of vocab) if (!words.has(word.hanzi)) words.set(word.hanzi, word);
  const chars = new Set([...words.keys()].flatMap((hanzi) => [...hanzi]));
  const maxLength = Math.max(0, ...[...words.keys()].map((hanzi) => [...hanzi].length));
  return { words, chars, maxLength };
}

/** Quick test for every line of a corpus: false when the text has a character no word has. */
export function mayMatch(text: string, lexicon: Lexicon): boolean {
  for (const char of text) {
    if (HAN.test(char) ? !lexicon.chars.has(char) : /[\p{L}\p{N}]/u.test(char)) return false;
  }
  return true;
}

/**
 * The sentence as phrases.json writes it, or null when it has something a phrase can't: Chinese
 * punctuation (also for the half-width one), one "…" for any ellipsis, no spaces, one mark where
 * there were several in a row ("。，" → "。"), and a final 。 (？ after 吗) when the source leaves it out.
 */
export function cleanChinese(text: string): string | null {
  let clean = text
    .normalize("NFC")
    .trim()
    .replace(/^[-－—–\s]+/, "")
    .replace(/\.{2,}|。{2,}|…+|⋯+/g, "…")
    .replace(/[,﹐.．?!:;()「」『』]/g, (c) => FULL_WIDTH[c]!)
    .replace(/\s+/g, "")
    .replace(/([，。！？、：；…])[，。！？、：；…]+/g, "$1")
    .replace(/([，。！？、：；…])([”’）]+)[，。！？、：；…]+/g, "$1$2");
  if (!clean || [...clean].some((c) => !HAN.test(c) && !PUNCTUATION.has(c))) return null;
  const first = [...clean][0]!;
  if (PUNCTUATION.has(first) && !OPENING.has(first)) return null;
  if (!FINAL.has([...clean].at(-1)!)) clean += /[吗呢]$/.test(clean) ? "？" : "。";
  return clean;
}

/**
 * Splits a clean sentence into vocabulary words and punctuation marks, with the fewest words; null
 * when some part isn't a known word. When two splits tie, the longest last word wins, as in reverse
 * maximum matching, which goes wrong less often in Chinese: 有时间 is 有 + 时间 (not 有时 + 间) and
 * 你好看 is 你 + 好看 (not 你好 + 看).
 */
export function segment(text: string, lexicon: Lexicon): string[] | null {
  const chars = [...text];
  // best[j]: the best split of chars[…j), computed from the start.
  const best: (string[] | null)[] = Array.from({ length: chars.length + 1 }, () => null);
  const words = (tokens: string[]) => tokens.filter((t) => !PUNCTUATION.has(t)).length;
  best[0] = [];
  for (let j = 1; j <= chars.length; j++) {
    if (PUNCTUATION.has(chars[j - 1]!)) {
      best[j] = best[j - 1] && [...best[j - 1]!, chars[j - 1]!];
      continue;
    }
    for (let length = Math.min(lexicon.maxLength, j); length >= 1; length--) {
      const word = chars.slice(j - length, j).join("");
      const before = best[j - length];
      if (!before || !lexicon.words.has(word)) continue;
      const split = [...before, word];
      if (!best[j] || words(split) < words(best[j]!)) best[j] = split;
    }
  }
  const tokens = best[chars.length];
  return tokens && resplit(tokens, lexicon);
}

/**
 * The splits that the fewest words get wrong, put right: 好的 is «vale» only as a clause of its own
 * (最好的朋友 is 最 + 好 + 的 + 朋友), 十分 is «ten minutes» after 点 or a number (三点十分, 二十分)
 * and 没有钱 is 没有 + 钱, not 没 + 有钱 «rich».
 */
function resplit(tokens: readonly string[], lexicon: Lexicon): string[] {
  const alone = (t: string | undefined) => t === undefined || PUNCTUATION.has(t);
  return tokens.flatMap((token, i) => {
    const before = tokens[i - 1];
    const after = tokens[i + 1];
    let parts = [token];
    if (token === "好的" && !(alone(before) && alone(after))) parts = ["好", "的"];
    if (token === "十分" && before && (before === "点" || BEFORE_HOUR.has(before))) parts = ["十", "分"];
    if (token === "没" && after === "有钱") parts = ["没有"];
    if (token === "有钱" && before === "没") parts = ["钱"];
    return parts.every((part) => lexicon.words.has(part)) ? parts : [token];
  });
}

/** Shorter than a sentence worth practising: fewer than MIN_WORDS different words or MIN_CHARS characters. */
export function isTooShort(tokens: readonly string[]): boolean {
  const words = tokens.filter((t) => !PUNCTUATION.has(t));
  return new Set(words).size < MIN_WORDS || [...words.join("")].length < MIN_CHARS;
}

/**
 * A stammer rather than a sentence (subtitles have many): one word over and over (不，不，不), a
 * word said twice in a row (朋友朋友) or a clause repeated (我不。我不。).
 */
export function isStammer(tokens: readonly string[]): boolean {
  if (new Set(tokens.filter((t) => !PUNCTUATION.has(t))).size < 2) return true;
  if (tokens.some((t, i) => !PUNCTUATION.has(t) && t === tokens[i + 1])) return true;
  const clauses = tokens
    .join(" ")
    .split(/\s*[，。！？、：；…“”‘’《》（）]\s*/)
    .filter(Boolean);
  return new Set(clauses).size < clauses.length;
}

/**
 * The swearing made of vocabulary words, which subtitles have by the hundred: 他妈的 and 去你妈的
 * («joder», «que te jodan»), 他妈 alone («¿quién coño…?»), 我的妈 («¡joder!») and 狗日的 («hijo de
 * puta»). 妈妈的 (mum's) and 他妈妈 (his mum) are left alone.
 */
const SWEARING = /他妈(?!妈)|(?<!妈)妈的|我的妈(?!妈)|狗日/;

/** What a classifier follows: a number, 几, 这, 那, 哪, 半 (半个) or 下 (下个星期, next week). */
const BEFORE_CLASSIFIER: ReadonlySet<string> = new Set("一二三四五六七八九十两百千万几这那哪半下");

/**
 * A word that is a classifier in the vocabulary («clasificador para…») but can't be one where it
 * stands, so the sentence means something else: 只 «solo» (我只吃肉, 这只是我), the name 本 (我叫本,
 * 我本人), the surname 张 (张老师), 口 «boca» (住口), 把 putting the object first (把钱包还我). A
 * classifier comes after a number or a demonstrative (这张吗？, 哪一只？), and 只 before 是 or 有 is
 * zhǐ even then (这只是时间问题). 个 is left alone: 有个问题 and 是个学生 just leave out the 一.
 */
export function hasMisreadClassifier(tokens: readonly string[], lexicon: Lexicon): boolean {
  return tokens.some((token, i) => {
    if (token === "个" || !lexicon.words.get(token)?.es.startsWith("clasificador")) return false;
    const before = tokens[i - 1];
    if (!before || !BEFORE_CLASSIFIER.has(before)) return true;
    return token === "只" && (tokens[i + 1] === "是" || tokens[i + 1] === "有");
  });
}

/**
 * Words that aren't the sum of the vocabulary words they are made of, so a sentence with them is
 * split wrong: 国家 «país» (not 国 + 家), 上海, 但是 and 不过 «pero», 分手 «romper», 回事
 * «asunto», 小说 «novela», 出卖 «traicionar», 天下 «el mundo», 想念 «echar de menos», 大家 «todos»,
 * 重要 «importante», 好像 «parece que», 前天 and 前年 «anteayer» and «hace dos años», 前来 «acudir»,
 * 近来 «últimamente», 水手 «marinero», 高手 «experto», the 好 of 不好意思 «perdón» and of 好几, 好些,
 * 好长 «bastante», and the ones with another reading: 过来 (guò), 长大 and 长高 (zhǎng), 重来 (chóng)
 * and 少女 (shào). They are looked for in the words of the sentence, not in its text: 中国家庭 is
 * 中国 + 家庭 and 今天下雨 is 今天 + 下雨.
 */
const FALSE_COMPOUNDS: ReadonlySet<string> = new Set([
  "国家",
  "上海",
  "但是",
  "不过",
  "分手",
  "回事",
  "小说",
  "出卖",
  "天下",
  "过来",
  "想念",
  "大家",
  "重要",
  "好像",
  "前天",
  "前年",
  "前来",
  "近来",
  "水手",
  "高手",
  "好意思",
  "好几",
  "好些",
  "好长",
  "长大",
  "长高",
  "重来",
  "少女",
]);
/** «Lately» and «had better», but also «the nearest» and «the best»: see hasFalseCompound. */
const SUPERLATIVES: ReadonlySet<string> = new Set(["最近", "最好"]);

/**
 * Whether a sentence has one of FALSE_COMPOUNDS, or 最近 or 最好 as an adverb: they are the sum of
 * their parts only before 的 (最近的银行) or closing the sentence (哪个最好？).
 */
export function hasFalseCompound(tokens: readonly string[]): boolean {
  return tokens.some((token, i) => {
    const pair = token + (tokens[i + 1] ?? "");
    if (!SUPERLATIVES.has(pair)) return FALSE_COMPOUNDS.has(pair);
    const after = tokens[i + 2];
    return after !== undefined && after !== "的" && !FINAL.has(after);
  });
}

/** 喂 as «to feed» (喂狗, wèi) and not the «¿diga?» of the telephone, which is a clause of its own. */
export function hasMisreadHello(tokens: readonly string[]): boolean {
  return tokens.some((token, i) => token === "喂" && !PUNCTUATION.has(tokens[i + 1] ?? "。"));
}

/** What 点 «hora» follows: a number or 几 (三点, 几点). */
const BEFORE_HOUR: ReadonlySet<string> = new Set("一二三四五六七八九十两几");

/**
 * 点 read as the hour where it is «un poco» (快点, 有点, 吃点什么, 来点咖啡): the hour comes after a
 * number or 几. (一点 is both «la una» and «un poco»: those are in the blocklist.)
 */
export function hasMisreadHour(tokens: readonly string[]): boolean {
  return tokens.some((token, i) => token === "点" && !BEFORE_HOUR.has(tokens[i - 1] ?? ""));
}

/**
 * The words of a sentence if it is a phrase (known words only, not too short, MAX_CHARS at most,
 * not a stammer, no swearing, no false compound, every classifier used as one, 点 as the hour and
 * 喂 as the greeting), else null.
 */
export function phraseTokens(text: string, lexicon: Lexicon): string[] | null {
  if (!mayMatch(text, lexicon)) return null; // first, as it rules out almost every line of a corpus
  const clean = cleanChinese(text);
  if (!clean || SWEARING.test(clean)) return null;
  if ([...clean].filter((c) => HAN.test(c)).length > MAX_CHARS) return null;
  const tokens = segment(clean, lexicon);
  if (!tokens || isTooShort(tokens) || isStammer(tokens)) return null;
  if (hasFalseCompound(tokens) || hasMisreadHour(tokens) || hasMisreadHello(tokens)) return null;
  return hasMisreadClassifier(tokens, lexicon) ? null : tokens;
}
