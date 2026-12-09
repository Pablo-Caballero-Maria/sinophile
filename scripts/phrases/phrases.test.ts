import { describe, expect, it } from "vitest";
import type { Lesson, VocabEntry } from "../../src/lib/types";
import {
  buildLexicon,
  cleanChinese,
  hasMisreadClassifier,
  isStammer,
  mayMatch,
  phraseTokens,
  segment,
} from "./lexicon";
import { phrasePinyin } from "./pinyin";
import { selectPhrases } from "./select";
import { cleanTranslation } from "./translation";

const word = (hanzi: string, pinyin: string, lesson = "1", id = pinyin.replace(/\W/g, "")): VocabEntry => ({
  id,
  hanzi,
  pinyin,
  es: hanzi,
  lesson,
});

const lesson1 = [
  word("我", "wǒ"),
  word("你", "nǐ"),
  word("是", "shì"),
  word("不", "bù"),
  word("学生", "xuéshēng"),
  word("中国", "Zhōngguó"),
  word("中国人", "Zhōngguórén"),
  word("人", "rén"),
  word("吗", "ma"),
  word("一", "yī"),
  word("十", "shí"),
  word("朋友", "péngyou"),
];
const lesson2 = [
  word("个", "gè", "2"),
  word("有", "yǒu", "2"),
  word("谁", "shéi", "2"),
  word("一月", "yīyuè", "2"),
];
const lessons: Lesson[] = [
  { id: "1", folder: "lección 1", number: 1, words: lesson1 },
  { id: "2", folder: "lección 2", number: 2, words: lesson2 },
];
const lexicon = buildLexicon([...lesson1, ...lesson2]);

describe("which sentences only use known words (lexicon.ts)", () => {
  it("cleans the punctuation up as phrases.json writes it", () => {
    expect(cleanChinese(" 你是学生吗 ")).toBe("你是学生吗？");
    expect(cleanChinese("我是学生")).toBe("我是学生。");
    expect(cleanChinese("- 你好, 我是学生...")).toBe("你好，我是学生…");
    expect(cleanChinese("「是谁?」")).toBe("“是谁？”");
    expect(cleanChinese("我是学生！！")).toBe("我是学生！");
    expect(cleanChinese("不。，我是学生？！")).toBe("不。我是学生？");
    expect(cleanChinese("“是谁？，”“是我。，”")).toBe("“是谁？”“是我。”");
    expect(cleanChinese("我叫Tom。")).toBeNull();
    expect(cleanChinese("我有3个朋友。")).toBeNull();
    expect(cleanChinese("。我是学生")).toBeNull();
  });

  it("rules out a line at once when a character is in no word", () => {
    expect(mayMatch("我是学生。", lexicon)).toBe(true);
    expect(mayMatch("我是老师。", lexicon)).toBe(false);
    expect(mayMatch("I am", lexicon)).toBe(false);
  });

  it("splits into the fewest words, punctuation apart", () => {
    expect(segment("我是中国人。", lexicon)).toEqual(["我", "是", "中国人", "。"]);
    expect(segment("你是谁？", lexicon)).toEqual(["你", "是", "谁", "？"]);
    expect(segment("我是老师。", lexicon)).toBeNull();
  });

  it("breaks a tie with the longest last word (reverse maximum matching)", () => {
    const words = [
      ["你", "nǐ"],
      ["有", "yǒu"],
      ["有时", "yǒushí"],
      ["时间", "shíjiān"],
      ["间", "jiān"],
      ["你好", "nǐ hǎo"],
      ["好看", "hǎokàn"],
      ["看", "kàn"],
      ["吗", "ma"],
    ];
    const tied = buildLexicon(words.map(([hanzi, pinyin]) => word(hanzi!, pinyin!)));
    expect(segment("你有时间吗？", tied)).toEqual(["你", "有", "时间", "吗", "？"]);
    expect(segment("你好看。", tied)).toEqual(["你", "好看", "。"]);
    expect(segment("你好。你有时。", tied)).toEqual(["你好", "。", "你", "有时", "。"]);
  });

  it("keeps sentences of two words or more and not too long", () => {
    expect(phraseTokens("我是学生", lexicon)).toEqual(["我", "是", "学生", "。"]);
    expect(phraseTokens("中国人。", lexicon)).toBeNull();
    expect(phraseTokens("我是" + "学生".repeat(12), lexicon)).toBeNull();
  });

  it("leaves out stammers: one word over and over, a word twice in a row, a clause repeated", () => {
    expect(isStammer(["不", "，", "不", "，", "不", "。"])).toBe(true);
    expect(isStammer(["朋友", "朋友", "朋友", "。"])).toBe(true);
    expect(isStammer(["我", "不", "。", "我", "不", "。"])).toBe(true);
    expect(isStammer(["不", "，", "不", "是", "。"])).toBe(false);
    expect(isStammer(["“", "是", "谁", "？", "”", "“", "是", "我", "。", "”"])).toBe(false);
    expect(phraseTokens("朋友朋友。", lexicon)).toBeNull();
  });

  it("leaves out a classifier that can't be one there: 只 «solo», the name 本, the surname 张", () => {
    const counted = buildLexicon([
      ...lesson1,
      { ...word("只", "zhī"), es: "clasificador para animales" },
      { ...word("本", "běn"), es: "clasificador para libros y cuadernos" },
      { ...word("张", "zhāng"), es: "clasificador para cosas planas (mesas o fotos)" },
      word("猫", "māo"),
      word("书", "shū"),
      word("老师", "lǎoshī"),
      word("这", "zhè"),
      word("哪", "nǎ"),
      word("叫", "jiào"),
      word("的", "de"),
      word("有", "yǒu"),
      { ...word("个", "gè"), es: "clasificador general (personas y cosas)" },
    ]);
    const tokens = (text: string) => segment(text, counted)!;
    for (const ok of [
      "我有一只猫。",
      "这本书是我的。",
      "这张吗？",
      "哪一只？",
      "我有个朋友。",
      "我是个学生。",
    ]) {
      expect(hasMisreadClassifier(tokens(ok), counted), ok).toBe(false);
    }
    for (const misread of ["我只是学生。", "这只是我。", "我叫本。", "张老师。"]) {
      expect(hasMisreadClassifier(tokens(misread), counted), misread).toBe(true);
      expect(phraseTokens(misread, counted), misread).toBeNull();
    }
  });

  it("leaves out the swearing made of 妈 (他妈的, 去你妈的, 我的妈), but not mum herself", () => {
    const family = buildLexicon([
      ...lesson1,
      word("他", "tā"),
      word("老师", "lǎoshī"),
      word("妈", "mā"),
      word("妈妈", "māma"),
      word("的", "de"),
      word("去", "qù"),
      word("在", "zài"),
    ]);
    for (const swearing of ["他妈的！", "你他妈的是谁？", "去你妈的。", "他妈是谁？", "我的妈。"]) {
      expect(phraseTokens(swearing, family), swearing).toBeNull();
    }
    expect(phraseTokens("你妈在中国。", family)).toEqual(["你", "妈", "在", "中国", "。"]);
    expect(phraseTokens("他妈妈是老师。", family)).toEqual(["他", "妈妈", "是", "老师", "。"]);
    expect(phraseTokens("我是你妈妈的学生。", family)).toEqual([
      "我",
      "是",
      "你",
      "妈妈",
      "的",
      "学生",
      "。",
    ]);
  });
});

describe("the pinyin of a phrase (pinyin.ts)", () => {
  const pinyin = (text: string) => phrasePinyin(segment(cleanChinese(text)!, lexicon)!, lexicon);

  it("takes each word's pinyin from vocab.json and capitalises each sentence", () => {
    expect(pinyin("我是中国人。")).toBe("Wǒ shì Zhōngguórén.");
    expect(pinyin("我朋友是学生。你是学生吗？")).toBe("Wǒ péngyou shì xuéshēng. Nǐ shì xuéshēng ma?");
  });

  it("changes the tone of 一 and 不 by context, like the curated sentences", () => {
    expect(pinyin("我不是学生。")).toBe("Wǒ bú shì xuéshēng.");
    expect(pinyin("我有一个朋友。")).toBe("Wǒ yǒu yí gè péngyou.");
    expect(pinyin("十一月一，是谁？")).toMatch(/^Shí yī/);
  });

  it("writes Latin punctuation with its spaces, quotes included", () => {
    expect(pinyin("“是谁？”“是我。”")).toBe('"Shì shéi?" "Shì wǒ."');
    expect(pinyin("不，我是学生。")).toBe("Bù, wǒ shì xuéshēng.");
  });
});

describe("translations as the sources write them (translation.ts)", () => {
  it("removes subtitle markup, a speaker's dash and stray spaces", () => {
    expect(cleanTranslation("<i>- Soy  estudiante .</i>")).toBe("Soy estudiante.");
    expect(cleanTranslation("{\\an8}Hola")).toBe("Hola");
    expect(cleanTranslation("`Abracadabra,' said he")).toBe("'Abracadabra,' said he");
  });

  it("rejects dialogues of two speakers, Chinese left inside and empty or very long lines", () => {
    expect(cleanTranslation("Hola. - Hola.")).toBeNull();
    expect(cleanTranslation("Transporte 373,")).toBeNull();
    expect(cleanTranslation("Soy 学生")).toBeNull();
    expect(cleanTranslation(" ... ")).toBeNull();
    expect(cleanTranslation("a".repeat(200))).toBeNull();
  });
});

describe("selecting the phrases of each lesson (select.ts)", () => {
  const pick = (
    candidates: Parameters<typeof selectPhrases>[0],
    options?: Parameters<typeof selectPhrases>[2],
  ) => selectPhrases(candidates, lessons, options);

  it("files each phrase in the lesson of its newest word, sorted by pinyin", () => {
    const result = pick([
      { zh: "我是学生。", en: "I'm a student.", source: "tatoeba:2" },
      { zh: "我有一个朋友", es: "Tengo un amigo.", source: "tatoeba:3" },
      { zh: "你是学生吗？", es: "¿Eres estudiante?", source: "tatoeba:1" },
      { zh: "我是老师。", es: "Soy profesor.", source: "tatoeba:4" },
    ]);
    expect(result.get("lección 1")!.map((p) => p.zh.join(""))).toEqual(["你是学生吗？", "我是学生。"]);
    expect(result.get("lección 2")).toEqual([
      {
        zh: ["我", "有", "一", "个", "朋友", "。"],
        pinyin: "Wǒ yǒu yí gè péngyou.",
        es: "Tengo un amigo.",
        source: "tatoeba:3",
      },
    ]);
  });

  it("keeps one copy of a sentence: the Spanish translation, else the most trusted source's", () => {
    const [phrase] = pick([
      { zh: "我是学生！", en: "I'm a student!", source: "tatoeba:1" },
      { zh: "我是学生。", es: "Soy estudiante.", source: "opensubtitles" },
      { zh: "我是学生。", en: "I am a student.", source: "wiktionary:学生" },
    ]).get("lección 1")!;
    expect(phrase).toMatchObject({ es: "Soy estudiante.", source: "opensubtitles" });
    const [english] = pick([
      { zh: "我是学生。", en: "I am a student.", source: "opensubtitles" },
      { zh: "我是学生。", en: "I'm a student.", source: "tatoeba:1" },
    ]).get("lección 1")!;
    expect(english).toEqual({
      zh: ["我", "是", "学生", "。"],
      pinyin: "Wǒ shì xuéshēng.",
      en: "I'm a student.",
      source: "tatoeba:1",
    });
  });

  it("past the limit, keeps the surest pairs of a source first", () => {
    const result = pick(
      [
        { zh: "我是学生。", es: "Soy estudiante.", source: "opensubtitles", score: 2 },
        { zh: "你是学生。", es: "Eres estudiante.", source: "opensubtitles", score: 9 },
      ],
      { maxPerLesson: 1 },
    );
    expect(result.get("lección 1")!.map((p) => p.es)).toEqual(["Eres estudiante."]);
  });

  it("leaves out the blocklist, sentences without a usable translation and, past the limit, the least trusted", () => {
    const result = pick(
      [
        { zh: "我是学生。", es: "Soy estudiante.", source: "opensubtitles" },
        { zh: "你是学生。", es: "Eres estudiante.", source: "tatoeba:1" },
        { zh: "你是中国人。", es: "Eres chino.", source: "tatoeba:2" },
        { zh: "我是中国人。", en: "我是中国人", source: "tatoeba:3" },
      ],
      { blocklist: new Set(["你是中国人"]), maxPerLesson: 1 },
    );
    expect(result.get("lección 1")!.map((p) => p.es)).toEqual(["Eres estudiante."]);
    expect(result.get("lección 2")).toEqual([]);
  });
});
