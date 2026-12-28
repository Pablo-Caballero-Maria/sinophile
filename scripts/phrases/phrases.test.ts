import { describe, expect, it } from "vitest";
import type { Lesson, VocabEntry } from "../../src/lib/types";
import {
  buildLexicon,
  cleanChinese,
  hasFalseCompound,
  hasMisreadClassifier,
  hasMisreadHello,
  hasMisreadHour,
  isStammer,
  isTooShort,
  mayMatch,
  phraseTokens,
  segment,
} from "./lexicon";
import { phrasePinyin } from "./pinyin";
import { selectPhrases, similarityKey } from "./select";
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

  it("puts right 好的 inside a clause, 十分 as minutes and 没有钱", () => {
    const words = [
      ["我", "wǒ"],
      ["最", "zuì"],
      ["好", "hǎo"],
      ["的", "de"],
      ["好的", "hǎo de"],
      ["朋友", "péngyou"],
      ["十", "shí"],
      ["分", "fēn"],
      ["十分", "shífēn"],
      ["三", "sān"],
      ["点", "diǎn"],
      ["高", "gāo"],
      ["没", "méi"],
      ["没有", "méiyǒu"],
      ["有钱", "yǒuqián"],
      ["钱", "qián"],
    ];
    const known = buildLexicon(words.map(([hanzi, pinyin]) => word(hanzi!, pinyin!)));
    expect(segment("好的，朋友。", known)).toEqual(["好的", "，", "朋友", "。"]);
    expect(segment("我最好的朋友。", known)).toEqual(["我", "最", "好", "的", "朋友", "。"]);
    expect(segment("三点十分。", known)).toEqual(["三", "点", "十", "分", "。"]);
    expect(segment("三点三十分。", known)).toEqual(["三", "点", "三", "十", "分", "。"]);
    expect(segment("我十分高。", known)).toEqual(["我", "十分", "高", "。"]);
    expect(segment("我没有钱。", known)).toEqual(["我", "没有", "钱", "。"]);
  });

  it("keeps whole sentences: three different words and six characters or more, and not too long", () => {
    expect(phraseTokens("我朋友是中国人", lexicon)).toEqual(["我", "朋友", "是", "中国人", "。"]);
    // Replies are not sentences to practise: 是，我。, 我是学生。
    expect(isTooShort(["是", "，", "我", "。"])).toBe(true);
    expect(phraseTokens("我是学生。", lexicon)).toBeNull();
    expect(phraseTokens("中国人，中国人，中国人。", lexicon)).toBeNull();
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
    expect(phraseTokens("你妈是中国人。", family)).toEqual(["你", "妈", "是", "中国人", "。"]);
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

  it("leaves out 点 «un poco» (吃点什么, 快点): the hour comes after a number or 几", () => {
    expect(hasMisreadHour(["现在", "三", "点", "了", "。"])).toBe(false);
    expect(hasMisreadHour(["几", "点", "了", "？"])).toBe(false);
    expect(hasMisreadHour(["你", "想", "吃", "点", "什么", "？"])).toBe(true);
    expect(hasMisreadHour(["快", "点", "。"])).toBe(true);
  });

  it("leaves out words that aren't the sum of their parts (国家 is not 国 + 家), looking at the words", () => {
    expect(hasFalseCompound(["这", "是", "我", "的", "国", "家", "。"])).toBe(true);
    expect(hasFalseCompound(["但", "是", "我", "喜欢", "她", "。"])).toBe(true);
    expect(hasFalseCompound(["我", "想", "念", "我", "的", "朋友", "。"])).toBe(true);
    expect(hasFalseCompound(["我", "是", "中国", "家庭", "的", "孩子", "。"])).toBe(false);
    expect(hasFalseCompound(["今天", "下雨", "了", "。"])).toBe(false);
    expect(hasFalseCompound(["这", "很", "重", "要", "。"])).toBe(true);
    expect(hasFalseCompound(["不", "好", "意思", "。"])).toBe(true);
  });

  it("takes 最近 and 最好 only as «the nearest» and «the best», not «lately» and «had better»", () => {
    expect(hasFalseCompound(["最", "近", "的", "银行", "在", "哪里", "？"])).toBe(false);
    expect(hasFalseCompound(["哪个", "最", "好", "？"])).toBe(false);
    expect(hasFalseCompound(["你", "最", "近", "好", "吗", "？"])).toBe(true);
    expect(hasFalseCompound(["你", "最", "好", "不要", "去", "。"])).toBe(true);
  });

  it("leaves out 喂 «to feed»: on the telephone it is a clause of its own", () => {
    expect(hasMisreadHello(["喂", "，", "你", "是", "谁", "？"])).toBe(false);
    expect(hasMisreadHello(["我", "喂", "狗", "。"])).toBe(true);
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
    expect(cleanTranslation("{\\an8}Hola, amigo")).toBe("Hola, amigo");
    expect(cleanTranslation("`Abracadabra,' said he")).toBe("'Abracadabra,' said he");
  });

  it("rejects dialogues of two speakers, Chinese left inside and empty or very long lines", () => {
    expect(cleanTranslation("Hola. - Hola.")).toBeNull();
    expect(cleanTranslation("Transporte 373,")).toBeNull();
    expect(cleanTranslation("Soy 学生")).toBeNull();
    expect(cleanTranslation(" ... ")).toBeNull();
    expect(cleanTranslation("a".repeat(200))).toBeNull();
  });

  it("rejects one-word replies (a loose subtitle), titles in capitals and garbled text", () => {
    expect(cleanTranslation("Sí.")).toBeNull();
    expect(cleanTranslation("¿Qué?")).toBeNull();
    expect(cleanTranslation("Hoy no.")).toBe("Hoy no.");
    expect(cleanTranslation("YEAH,SHEWASMYSISTER.")).toBeNull();
    expect(cleanTranslation("Â¿DÃ³nde estÃ¡ vuestra hermana?")).toBeNull();
    expect(cleanTranslation("¿Dónde está vuestra hermana?")).toBe("¿Dónde está vuestra hermana?");
    expect(cleanTranslation("I'm from the USA.")).toBe("I'm from the USA.");
  });
});

describe("selecting the phrases of each lesson (select.ts)", () => {
  const pick = (
    candidates: Parameters<typeof selectPhrases>[0],
    options?: Parameters<typeof selectPhrases>[2],
  ) => selectPhrases(candidates, lessons, options);

  it("files each phrase in the lesson of its newest word, sorted by pinyin", () => {
    const result = pick([
      { zh: "我朋友是中国人。", en: "My friend is Chinese.", source: "tatoeba:2" },
      { zh: "我有一个中国朋友", es: "Tengo un amigo chino.", source: "tatoeba:3" },
      { zh: "你是中国学生吗？", es: "¿Eres estudiante chino?", source: "tatoeba:1" },
      { zh: "我是老师的朋友。", es: "Soy amigo del profesor.", source: "tatoeba:4" },
    ]);
    expect(result.get("lección 1")!.map((p) => p.zh.join(""))).toEqual([
      "你是中国学生吗？",
      "我朋友是中国人。",
    ]);
    expect(result.get("lección 2")).toEqual([
      {
        zh: ["我", "有", "一", "个", "中国", "朋友", "。"],
        pinyin: "Wǒ yǒu yí gè Zhōngguó péngyou.",
        es: "Tengo un amigo chino.",
        source: "tatoeba:3",
      },
    ]);
  });

  it("keeps one copy of a sentence: the Spanish translation, else the most trusted source's", () => {
    const [phrase] = pick([
      { zh: "我是中国学生！", en: "I'm a Chinese student!", source: "tatoeba:1" },
      { zh: "我是中国学生。", es: "Soy estudiante chino.", source: "opensubtitles" },
      { zh: "我是中国学生。", en: "I am a Chinese student.", source: "wiktionary:学生" },
    ]).get("lección 1")!;
    expect(phrase).toMatchObject({ es: "Soy estudiante chino.", source: "opensubtitles" });
    const [english] = pick([
      { zh: "我是中国学生。", en: "I am a Chinese student.", source: "opensubtitles" },
      { zh: "我是中国学生。", en: "I'm a Chinese student.", source: "tatoeba:1" },
    ]).get("lección 1")!;
    expect(english).toEqual({
      zh: ["我", "是", "中国", "学生", "。"],
      pinyin: "Wǒ shì Zhōngguó xuéshēng.",
      en: "I'm a Chinese student.",
      source: "tatoeba:1",
    });
  });

  it("past the limit, keeps the surest pairs of a source first", () => {
    const result = pick(
      [
        { zh: "我是中国学生。", es: "Soy estudiante chino.", source: "opensubtitles", score: 2 },
        { zh: "你不是中国人。", es: "No eres chino.", source: "opensubtitles", score: 9 },
      ],
      { maxPerLesson: 1 },
    );
    expect(result.get("lección 1")!.map((p) => p.es)).toEqual(["No eres chino."]);
  });

  it("leaves out the blocklist, sentences without a usable translation and, past the limit, the least trusted", () => {
    const result = pick(
      [
        { zh: "我是中国学生。", es: "Soy estudiante chino.", source: "opensubtitles" },
        { zh: "你不是中国学生。", es: "No eres estudiante chino.", source: "tatoeba:1" },
        { zh: "你朋友是中国人。", es: "Tu amigo es chino.", source: "tatoeba:2" },
        { zh: "我朋友是中国人。", en: "我朋友是中国人", source: "tatoeba:3" },
        { zh: "我朋友有一个。", es: "Sí.", source: "tatoeba:4" },
      ],
      { blocklist: new Set(["你朋友是中国人"]), maxPerLesson: 1 },
    );
    expect(result.get("lección 1")!.map((p) => p.es)).toEqual(["No eres estudiante chino."]);
    expect(result.get("lección 2")).toEqual([]);
  });

  it("keeps one phrase of each kind: the persons and the particles of other lessons don't make it different", () => {
    const lesson2 = new Set(["个", "有", "谁", "一月"]);
    expect(similarityKey(["我", "有", "一", "个", "中国", "朋友"], lesson2)).toBe(
      similarityKey(["你", "有", "一", "个", "中国", "朋友", "吗"], new Set([...lesson2, "是"])),
    );
    // A word of the phrase's own lesson always counts (吗 in a lesson that teaches it).
    expect(similarityKey(["你", "有", "朋友", "吗"], new Set(["吗"]))).not.toBe(
      similarityKey(["你", "有", "朋友"], new Set(["吗"])),
    );
    const result = pick([
      { zh: "我有一个中国朋友。", es: "Tengo un amigo chino.", source: "tatoeba:1" },
      { zh: "你有一个中国朋友吗？", es: "¿Tienes un amigo chino?", source: "tatoeba:2" },
    ]);
    expect(result.get("lección 2")!.map((p) => p.es)).toHaveLength(1);
  });

  it("keeps a few phrases per word of the lesson, so that one word doesn't fill it", () => {
    const result = pick(
      [
        { zh: "我有一个中国朋友。", es: "Tengo un amigo chino.", source: "tatoeba:1" },
        { zh: "你有中国朋友吗？", es: "¿Tienes amigos chinos?", source: "tatoeba:2" },
        { zh: "谁是中国学生？", es: "¿Quién es estudiante chino?", source: "tatoeba:3" },
      ],
      { maxPerWord: 1 },
    );
    // 有 already has its phrase; 谁 doesn't.
    expect(result.get("lección 2")!.map((p) => p.zh.join(""))).toEqual([
      "谁是中国学生？",
      "我有一个中国朋友。",
    ]);
  });
});
