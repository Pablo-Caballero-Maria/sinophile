import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import hsk from "../../../data/hsk2.json";
import { readDataDir } from "../../../scripts/data-files";
import { hasFalseCompound, hasMisreadHello, hasMisreadHour, isTooShort } from "../../../scripts/phrases/lexicon";
import { similarityKey } from "../../../scripts/phrases/select";
import { hskSummary } from "../hsk";
import { normalizeLatin, splitMeanings } from "../text";
import { suggestId, vocabLine } from "./format";
import { lessonNumber, sanitizeAllExercises, sanitizeAllPhrases, sanitizeExercises, sanitizeLessons, type LessonBundle } from "./validate";

const raw = readDataDir(fileURLToPath(new URL("../../../data", import.meta.url)));
const bundle: LessonBundle = { lessons: raw.lessons.map(({ folder, vocab }) => ({ folder, vocab })), ignored: raw.ignored };
const real = sanitizeLessons(bundle);
const exercisesByFolder = Object.fromEntries(raw.lessons.map((l) => [l.folder, l.exercises]));
const realExercises = sanitizeAllExercises(exercisesByFolder, real.lessons);
const realPhrases = sanitizeAllPhrases(Object.fromEntries(raw.lessons.map((l) => [l.folder, l.phrases])), real.lessons);

describe("data/ folder (the real lessons)", () => {
  it("has one valid «lección N» folder per class, in order", () => {
    expect(raw.ignored).toEqual([]);
    expect(real.issues).toEqual([]);
    expect(real.lessons).toHaveLength(raw.lessons.length);
    expect(real.lessons.map((l) => l.number)).toEqual(real.lessons.map((_, i) => i + 1));
    expect(real.lessons.slice(0, 2).map((l) => [l.id, l.folder])).toEqual([
      ["1", "lección 1"],
      ["2", "lección 2"],
    ]);
  });

  it("every word has a valid exercise set", () => {
    expect(realExercises.issues.filter((i) => i.level !== "info")).toEqual([]);
    expect(realExercises.missing).toEqual([]);
  });

  it("curated sentences only use words of the same or earlier lessons", () => {
    const numberOf = new Map(real.lessons.map((l) => [l.id, l.number]));
    // People's names (我叫Pablo) may appear in dialogues, but not in the example sentences, which
    // are also read aloud and checked with speech recognition.
    const name = /^\p{Lu}\p{Ll}+$/u;
    for (const lesson of real.lessons) {
      const known = new Set(real.entries.filter((w) => numberOf.get(w.lesson)! <= lesson.number).map((w) => w.hanzi));
      const ok = (token: string) => known.has(token) || /^[，。！？、]$/.test(token);
      for (const word of lesson.words) {
        const set = realExercises.file.words[word.id];
        for (const s of set.examples) {
          for (const token of s.zh) expect(ok(token), `${word.id}: ${token} (${s.zh.join("")})`).toBe(true);
        }
        for (const s of set.exercises.flatMap((e) => (e.type === "dialogue" ? [e.prompt, e.answer, ...e.wrong] : []))) {
          for (const token of s.zh) expect(ok(token) || name.test(token), `${word.id}: ${token} (${s.zh.join("")})`).toBe(true);
        }
      }
    }
  });
});

describe("data/ folder: the real phrases (npm run phrases)", () => {
  it("every lesson has a valid phrases.json, each phrase in the lesson of its newest word", () => {
    expect(realPhrases.issues).toEqual([]);
    for (const lesson of raw.lessons) {
      const file = lesson.phrases as { phrases: unknown[] };
      expect(Array.isArray(file?.phrases), lesson.folder).toBe(true);
      expect(realPhrases.phrases.filter((p) => `lección ${p.lesson}` === lesson.folder)).toHaveLength(file.phrases.length);
    }
    expect(realPhrases.phrases.length).toBeGreaterThan(100);
  });

  it("phrases are whole sentences of known words, once each, translated and credited", () => {
    const texts = realPhrases.phrases.map((p) => p.zh.join(""));
    expect(new Set(texts).size).toBe(texts.length);
    for (const p of realPhrases.phrases) {
      expect(p.words.length, p.zh.join("")).toBeGreaterThanOrEqual(1);
      // Whole sentences, not replies like 是，我。: three different words and six characters or more.
      expect(isTooShort(p.zh), p.zh.join("")).toBe(false);
      expect(hasFalseCompound(p.zh) || hasMisreadHour(p.zh) || hasMisreadHello(p.zh), p.zh.join("")).toBe(false);
      expect(p.translation.match(/\p{L}+/gu)!.length, p.translation).toBeGreaterThanOrEqual(2);
      expect(p.translation).not.toMatch(/\p{Script=Han}/u);
      expect(p.source).toMatch(/^(tatoeba:\d+|wiktionary:.+|mnemosyne|opensubtitles)$/);
    }
    expect(realPhrases.phrases.filter((p) => p.lang === "es").length).toBeGreaterThan(0);
  });

  it("each lesson's phrases are varied: none is the same as another but for the persons or the particles", () => {
    for (const lesson of real.lessons) {
      const own = new Set(lesson.words.map((w) => w.hanzi));
      const keys = realPhrases.phrases
        .filter((p) => p.lesson === lesson.id)
        .map((p) => similarityKey(p.zh.filter((t) => !/^[，。！？、：；“”‘’《》（）…]$/.test(t)), own));
      expect(keys.length - new Set(keys).size, lesson.folder).toBe(0);
    }
  });
});

describe("words the learner asked to fix", () => {
  const wordOf = (hanzi: string) => real.entries.find((w) => w.hanzi === hanzi);

  it("«domingo» is 星期日; 星期天 (lesson 9, from the HSK 1 list) only appears in its own word set", () => {
    expect(wordOf("星期日")).toMatchObject({ id: "xingqitian", pinyin: "xīngqīrì", es: "domingo", lesson: "2" });
    expect(wordOf("星期天")).toMatchObject({ id: "xingqitian-coloquial", pinyin: "xīngqītiān", es: "domingo (coloquial)", lesson: "9" });
    const { note, ...exercises } = realExercises.file.words.xingqitian;
    expect(note).toContain("星期天");
    const others = Object.entries(realExercises.file.words).filter(([id]) => id !== "xingqitian" && id !== "xingqitian-coloquial");
    expect(JSON.stringify([exercises, others])).not.toContain("星期天");
    expect(JSON.stringify([exercises, others])).not.toMatch(/ngqītiān/i);
  });

  it("lesson 4: 周 and 号 are synonyms of 星期 and 日, and the three ways of asking the age are there", () => {
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    expect(meanings("周")).toEqual(meanings("星期"));
    expect(meanings("号")).toEqual(meanings("日"));
    for (const hanzi of ["叫", "什么", "名字", "大家好", "哪", "国", "是吗", "几", "岁", "多大", "您", "年纪"]) {
      expect(wordOf(hanzi)?.lesson, hanzi).toBe("4");
    }
    const colours = ["黄色", "蓝色", "白色", "灰色", "棕色", "紫色", "橙色", "黑色", "红色", "粉色", "绿色"];
    expect(colours.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(colours.map(() => "4"));
    const sentences = (id: string) => realExercises.file.words[id].examples.map((s) => s.zh.join(""));
    expect(sentences("ji")).toContain("你几岁？");
    expect(sentences("duoda")).toContain("你多大？");
    expect(sentences("nianji")).toContain("您多大年纪？");
  });

  it("lesson 5: the class list, with 家/房子, 汽车/车 and 两/二 sharing a meaning", () => {
    const words = ["家", "住", "在", "乡村", "顶", "帽子", "都", "邻居", "伦敦", "小", "睡", "椅子", "上", "教室", "常常", "自己", "修", "汽车", "自行车", "吃", "巧克力", "开", "工作", "个", "两", "这", "那"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "5"));
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    expect(meanings("家")).toEqual(expect.arrayContaining(meanings("房子")));
    expect(meanings("汽车")).toEqual(expect.arrayContaining(meanings("车")));
    expect(wordOf("伦敦")).toMatchObject({ pinyin: "Lúndūn", es: "Londres" });
    expect(meanings("两")).toEqual(expect.arrayContaining(["dos"]));
    expect(meanings("二")).toEqual(expect.arrayContaining(["dos"]));
  });

  it("lesson 6: the class list and the colour question", () => {
    const words = ["早上好", "狗", "只", "张", "想", "苹果", "书包", "是什么颜色的", "米色", "金色", "银色", "青色", "浅蓝色", "深蓝色", "浅绿色", "深绿色", "暗红色", "紫红色", "奶油色", "彩色"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "6"));
    expect(wordOf("早上好")).toMatchObject({ pinyin: "zǎoshang hǎo", es: "buenos días" });
    const sentences = (id: string) => realExercises.file.words[id].examples.map((s) => s.zh.join(""));
    expect(sentences("shishenmeyansede")).toContain("你的书包是什么颜色的？");
  });

  it("lesson 7: the mainland words 圆珠笔 and 橡皮 (the ids stay, so progress is kept)", () => {
    expect(wordOf("圆珠笔")).toMatchObject({ id: "yuanzibi", pinyin: "yuánzhūbǐ", es: "bolígrafo", lesson: "7" });
    expect(wordOf("橡皮")).toMatchObject({ id: "xiangpica", pinyin: "xiàngpí", es: "goma de borrar", lesson: "7" });
    // Taiwan's words only appear in the notes that mention them.
    const { yuanzibi, xiangpica, ...others } = realExercises.file.words;
    const withoutNotes = JSON.stringify([{ ...yuanzibi, note: "" }, { ...xiangpica, note: "" }, others]);
    expect(withoutNotes).not.toMatch(/原子笔|橡皮擦|yuánzǐbǐ|xiàngpícā/);
    expect(yuanzibi.note).toContain("原子笔");
    expect(xiangpica.note).toContain("橡皮擦");
  });

  it("lesson 8: the class list, without repeating the countries of lessons 1 and 7", () => {
    const words = ["法国", "法国人", "英国", "英国人", "日本", "日本人", "德国", "德国人", "美国人", "认识", "但", "家人", "意大利人", "意大利", "明天", "可以", "马德里", "马德里本地人", "用", "要", "冰水", "这些", "贵", "米饭", "可乐", "学", "汉语", "和", "逛街", "去看电影", "去", "看", "电影", "位", "客人", "名", "员工", "杂志", "纸", "照片", "事情", "条", "裤子", "鱼", "路", "把", "伞", "根", "筷子", "绳子", "支"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "8"));
    expect(["中国", "中国人", "西班牙", "西班牙人", "美国"].map((hanzi) => real.entries.filter((w) => w.hanzi === hanzi).map((w) => w.lesson))).toEqual([["1"], ["1"], ["1"], ["1"], ["7"]]);
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    expect(meanings("家人")).toEqual(expect.arrayContaining(meanings("家").filter((m) => m === "familia")));
    expect(meanings("汉语")).toEqual(meanings("中文"));
    // «francés/esa» would split into the meanings «francés» and «esa» (那 is «ese, esa, eso»).
    expect(meanings("法国人")).toEqual(["frances", "francesa"]);
    expect(meanings("马德里本地人")).toEqual(["madrileno", "madrilena"]);
  });

  it("lesson 9: the class list from the HSK 1, with 大学(生), 小学(生), 中学(生) and 它(们) split in two", () => {
    const words = ["爱", "吧", "白天", "半", "包子", "边", "不要", "唱", "大学", "大学生", "点", "分", "分钟", "歌", "公司", "还", "汉字", "好吃", "好看", "回", "今年", "今天", "开车", "来", "冷", "零", "卖", "没事", "们", "明年", "哪个", "哪里", "哪儿", "哪些", "那边", "那个", "那儿", "那些", "女士", "少", "事", "水果", "它", "它们", "她们", "太", "天", "问", "下", "小学", "小学生", "些", "写", "星期天", "一半", "一下", "一些", "有的", "有些", "雨", "元", "早", "这边", "这个", "这儿", "中午", "中学", "中学生", "字"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "9"));
    const hsk1 = new Set(hsk.words.filter((w) => w[2] === 1).map((w) => w[0]));
    expect(words.filter((hanzi) => !hsk1.has(hanzi))).toEqual([]);
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    // Synonyms share a meaning, so that neither is offered as a wrong answer for the other.
    expect(meanings("分钟")).toEqual(meanings("分"));
    expect(meanings("天")).toEqual(meanings("日"));
    expect(meanings("哪儿")).toEqual(meanings("哪里"));
    expect(meanings("这儿")).toEqual(meanings("这里"));
    expect(meanings("那儿")).toEqual(meanings("那里"));
    expect(meanings("事")).toEqual(expect.arrayContaining(meanings("事情")));
    expect(meanings("哪个")).toEqual(["cual", ...meanings("谁")]);
    expect(wordOf("一些")?.pinyin).toBe("yìxiē");
    // The erhua forms are words of their own, but every other sentence says 这里, 那里, 哪里.
    const erhua = ["zher", "nar", "nar-donde"];
    const others = Object.entries(realExercises.file.words)
      .filter(([id]) => !erhua.includes(id))
      .map(([, set]) => [set.examples, set.exercises]);
    expect(JSON.stringify(others)).not.toMatch(/这儿|那儿|哪儿/);
  });

  it("lesson 10: the class list, with the paper's 万 and 听 read wàn and tīng, and 过 told apart from 了", () => {
    const words = ["时", "手", "头", "万", "爷爷", "意思", "有时", "右", "这么", "过", "了", "过年", "过去", "间", "进", "进去", "考", "快", "快乐", "快要", "没意思", "门口", "奶奶", "男孩儿", "女孩儿", "上去", "去年", "上午", "上学", "听", "外", "玩", "下午", "下雨", "小时", "啊", "爱好", "本子", "长", "出", "出国", "出门", "飞"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "10"));
    // Every word is a word of the HSK 2 list, and turns its own square green on the home page.
    const inHsk = new Set(hsk.words.map((w) => w[0]));
    expect(words.filter((hanzi) => !inHsk.has(hanzi))).toEqual([]);
    const { known } = hskSummary(real.entries);
    expect(words.filter((hanzi) => known.get(hanzi)?.hanzi !== hanzi)).toEqual([]);
    expect(wordOf("万")).toMatchObject({ pinyin: "wàn" });
    expect(wordOf("听")).toMatchObject({ pinyin: "tīng" });
    // The particles are unstressed, as in the HSK list: 过 guo (guò is the verb, in 过年 and 过去), 啊 a.
    expect([wordOf("过")?.pinyin, wordOf("了")?.pinyin, wordOf("啊")?.pinyin]).toEqual(["guo", "le", "a"]);
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    expect(meanings("过")).not.toEqual(expect.arrayContaining(meanings("了")));
    // Synonyms share a meaning, so that neither is offered as a wrong answer for the other.
    expect(meanings("男孩儿")).toEqual(meanings("男孩"));
    expect(meanings("女孩儿")).toEqual(meanings("女孩"));
    expect(meanings("进")).toEqual(expect.arrayContaining(meanings("进去")));
    expect(meanings("时")).toEqual(expect.arrayContaining(meanings("时间")));
    expect(meanings("小时")).toEqual(meanings("点"));
    expect(meanings("爱好")).toEqual(expect.arrayContaining(meanings("喜欢")));
    // 男孩儿 and 女孩儿, like 这儿, 那儿 and 哪儿, only appear in the erhua words' own sets.
    const erhua = ["zher", "nar", "nar-donde", "nanhaier", "nvhaier"];
    const others = Object.entries(realExercises.file.words)
      .filter(([id]) => !erhua.includes(id))
      .map(([, set]) => [set.examples, set.exercises]);
    expect(JSON.stringify(others)).not.toMatch(/男孩儿|女孩儿/);
  });

  it("lesson 11: the family, without repeating the words of lessons 1, 2 and 10", () => {
    const words = ["家庭", "姥爷", "姥姥", "伯伯", "叔叔", "姑姑", "爸", "妈", "舅舅", "阿姨", "堂姐妹", "堂兄弟", "表兄弟", "表姐妹", "侄子", "侄女", "孙子", "孙女", "外甥女", "外甥", "祖先", "亲戚", "姻亲", "长辈", "血统", "结婚", "婚姻", "关系"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "11"));
    const repeated = ["我", "哥哥", "弟弟", "姐姐", "妹妹", "儿子", "女儿", "爷爷", "奶奶"];
    expect(repeated.map((hanzi) => real.entries.filter((w) => w.hanzi === hanzi).map((w) => w.lesson))).toEqual([["1"], ["2"], ["2"], ["2"], ["2"], ["2"], ["2"], ["10"], ["10"]]);
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    // The grandparents of each side are told apart, and so are the uncles, aunts and cousins.
    expect(wordOf("爷爷")).toMatchObject({ id: "yeye", es: "abuelo paterno" });
    expect(wordOf("奶奶")).toMatchObject({ id: "nainai", es: "abuela paterna" });
    const family = ["爷爷", "姥爷", "奶奶", "姥姥", "伯伯", "叔叔", "舅舅", "姑姑", "阿姨", "堂兄弟", "表兄弟", "堂姐妹", "表姐妹", "侄子", "外甥", "侄女", "外甥女"];
    const all = family.flatMap(meanings);
    expect(new Set(all).size).toBe(all.length);
    // Synonyms share a meaning, so that neither is offered as a wrong answer for the other.
    expect(meanings("爸")).toEqual(expect.arrayContaining([...meanings("父亲"), ...meanings("爸爸")]));
    expect(meanings("妈")).toEqual(expect.arrayContaining([...meanings("母亲"), ...meanings("妈妈")]));
    expect(meanings("家庭")).toEqual(meanings("家人"));
    expect(meanings("家")).toEqual(expect.arrayContaining(meanings("家庭")));
    expect(wordOf("长辈")?.pinyin).toBe("zhǎngbèi");
  });

  it("lesson 12: characters grouped by their radical, new as words, with 行 «vale» and 明 «claro»", () => {
    const words = ["河", "海", "洋", "仁", "明", "情", "行", "往", "徒", "安", "室", "说", "词", "语", "心"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "12"));
    // The compounds of earlier lessons (明天, 事情, 自行车, 教室, 汉语…) stay one word each.
    expect(["明天", "事情", "自行车", "教室", "办公室", "汉语"].map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(["8", "8", "5", "5", "7", "8"]);
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    // The sentences use 行 as «vale» (行吗？) and 明 as «claro» (明说), so the glosses say it too.
    expect(meanings("行")).toEqual(["caminar", "vale"]);
    expect(meanings("明")).toEqual(["brillante", "claro"]);
    // 室 is not the classifier 间, and 语 is not one of the languages (中文 «chino (idioma)»).
    const all = words.flatMap(meanings);
    expect(new Set(all).size).toBe(all.length);
    const others = real.entries.filter((w) => w.lesson !== "12").flatMap((w) => splitMeanings(w.es).map(normalizeLatin));
    // Only «vale», shared with 好的 (lesson 14): the two accept a proposal.
    expect(all.filter((m) => others.includes(m))).toEqual(["vale"]);
    // Bound characters appear inside compounds made of known words: 海 + 洋, 心 + 情, 外 + 语, 小 + 心…
    const sentences = (id: string) => realExercises.file.words[id].examples.map((s) => s.zh.join(""));
    expect(sentences("yang")).toContain("海洋是蓝色的。");
    expect(sentences("xin")).toContain("我今天很开心。");
  });

  it("lesson 13: work, studies and places, without repeating the words of earlier lessons", () => {
    const words = ["家中", "最", "最小", "每天", "到", "做", "念", "兄妹", "北京", "退休", "公园", "运动", "工程师", "家庭主妇", "饭", "经济学", "主修", "国际贸易", "高中", "国外", "念书", "希望", "将来", "像", "一样", "医生", "律师", "美发师", "记者", "音乐家", "服务生", "作家", "董事", "校长", "画家", "歌手", "护士", "厨师", "警察", "学校", "药店", "餐厅", "银行", "加油站", "海滩", "旅馆", "火车站", "飞机场"];
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "13"));
    const repeated = ["年纪", "工作", "好吃", "大学", "公司", "哪里"];
    expect(repeated.map((hanzi) => real.entries.filter((w) => w.hanzi === hanzi).map((w) => w.lesson))).toEqual([["4"], ["5"], ["9"], ["9"], ["9"], ["9"]]);
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    // Synonyms share a meaning, so that neither is offered as a wrong answer for the other.
    expect(meanings("高中")).toEqual(meanings("中学"));
    expect(meanings("念书")).toEqual(meanings("学"));
    expect(meanings("念")).toEqual(expect.arrayContaining(meanings("学")));
    expect(meanings("到")).toEqual(expect.arrayContaining(meanings("去")));
    expect(meanings("董事")).toEqual(meanings("校长"));
    // 最 is a word of its own («el más»), so 最小 is «el más pequeño».
    expect(meanings("最")).toEqual(["el mas", "lo mas"]);
    expect(wordOf("最小")?.es).toBe("el más pequeño (el menor)");
    // Characters with two readings: 行 háng, 长 zhǎng, 乐 yuè.
    expect(["银行", "校长", "音乐家"].map((hanzi) => wordOf(hanzi)?.pinyin)).toEqual(["yínháng", "xiàozhǎng", "yīnyuèjiā"]);
    const sentences = (id: string) => realExercises.file.words[id].examples.map((s) => s.zh.join(""));
    expect(sentences("zuo")).toContain("你做什么工作？");
    expect(sentences("zuixiao")).toContain("我是家中年纪最小的。");
  });

  it("lesson 14: requests, thanks and taxis, without repeating the words of earlier lessons", () => {
    const words = ["对不起", "看见", "学习", "前", "回来", "喂", "先生", "能", "没关系", "没", "后面", "男", "女", "例如", "喝", "水", "怎么", "饭店", "现在", "杯子", "多少", "坐", "出租车", "好的", "谢谢", "好"];
    expect(words).toHaveLength(26);
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "14"));
    const meanings = (hanzi: string) => splitMeanings(wordOf(hanzi)!.es).map(normalizeLatin);
    // Synonyms share a meaning, so that neither is offered as a wrong answer for the other.
    for (const [a, b] of [["学习", "学"], ["饭店", "餐厅"], ["饭店", "旅馆"], ["没关系", "没事"], ["好的", "行"]])
      expect(meanings(a!).some((m) => meanings(b!).includes(m)), `${a} / ${b}`).toBe(true);
    // 对不起 without the tone of 不, and 喂 as it is said on the telephone.
    expect(["对不起", "喂", "多少"].map((hanzi) => wordOf(hanzi)?.pinyin)).toEqual(["duìbuqǐ", "wéi", "duōshao"]);
    const sentences = (id: string) => realExercises.file.words[id].examples.map((s) => s.zh.join(""));
    expect(sentences("wei-telefono")).toContain("喂，张先生在家吗？");
    expect(sentences("duoshao")).toContain("这本书多少钱？");
    // It doesn't use the words of lesson 15.
    const later = new Set(real.entries.filter((w) => w.lesson === "15").map((w) => w.hanzi));
    const used = real.entries.filter((w) => w.lesson === "14").flatMap((w) => realExercises.file.words[w.id].examples);
    expect(used.flatMap((s) => s.zh).filter((t) => later.has(t))).toEqual([]);
  });

  it("lesson 15: the comparison with 比 and its adjectives", () => {
    const words = ["比", "十分", "非常", "更", "一点儿", "得多", "多", "高", "箱子", "重", "公斤", "那么", "大", "聪明", "矮", "坏", "美丽", "丑陋", "瘦", "胖", "慢", "无聊", "硬", "软", "远", "近"];
    expect(words).toHaveLength(26);
    expect(words.map((hanzi) => wordOf(hanzi)?.lesson)).toEqual(words.map(() => "15"));
    const repeated = ["小", "快", "这么", "还"];
    expect(repeated.flatMap((hanzi) => real.entries.filter((w) => w.hanzi === hanzi && w.lesson === "15"))).toEqual([]);
    expect(["得多", "聪明", "一点儿"].map((hanzi) => wordOf(hanzi)?.pinyin)).toEqual(["de duō", "cōngming", "yìdiǎnr"]);
    const comparing = Object.values(realExercises.file.words)
      .flatMap((set) => set.examples)
      .filter((s) => s.zh.includes("比"))
      .map((s) => s.zh.join(""));
    expect(comparing).toEqual(expect.arrayContaining(["我爸爸比我妈妈大。", "这个比那个好多了。", "哥哥比弟弟重两公斤。"]));
    // 很, 十分 and 非常 don't go with 比 («这个比那个很好» is wrong).
    expect(comparing.filter((s) => /比[^，。！？]*(很|十分|非常)/.test(s))).toEqual([]);
  });

  it("classifiers are words of their own, as in the HSK list (the nouns keep their ids)", () => {
    const pairs = [
      ["benshu", "书", "ben", "本", "3"],
      ["jianyifu", "衣服", "jian-ropa", "件", "3"],
      ["donglou", "楼", "dong", "栋", "3"],
      ["zhigou", "狗", "zhi-animal", "只", "6"],
    ];
    for (const [nounId, noun, classifierId, classifier, lesson] of pairs) {
      expect(wordOf(noun)).toMatchObject({ id: nounId, lesson });
      expect(wordOf(classifier)).toMatchObject({ id: classifierId, lesson });
      expect(wordOf(classifier)!.es).toMatch(/^clasificador para /);
    }
    // 张桌子 repeated 桌子 (lesson 3): its id is now the classifier.
    expect(wordOf("张")).toMatchObject({ id: "zhangzhuozi", lesson: "6" });
    const glued = /本书|件衣服|栋楼|只狗|张桌子/;
    expect(real.entries.filter((w) => glued.test(w.hanzi))).toEqual([]);
    const tokens = Object.values(realExercises.file.words).flatMap((set) => [
      ...set.examples,
      ...set.exercises.flatMap((e) => (e.type === "dialogue" ? [e.prompt, e.answer, ...e.wrong] : [])),
    ]);
    expect(tokens.flatMap((s) => s.zh).filter((t) => glued.test(t))).toEqual([]);
  });

  it("glosses: «;» between meanings, «/» only before the digits (uno / 1), no «,» inside parentheses", () => {
    for (const w of real.entries) {
      expect(w.es.replace(/ \/ \d+$/, ""), w.hanzi).not.toContain("/");
      expect(w.es, w.hanzi).toBe(w.es.trim());
      // splitMeanings cuts at every «,» «;» «/» before it drops the parentheses: none may be inside them.
      for (const m of splitMeanings(w.es)) expect(m, `${w.hanzi}: «${w.es}»`).toMatch(/^[^()]+$/);
    }
  });

  it("lesson 1 has the nationalities, told apart from the languages", () => {
    expect(wordOf("中国人")).toMatchObject({ pinyin: "Zhōngguórén", es: "chino (nacionalidad)", lesson: "1" });
    expect(wordOf("西班牙人")).toMatchObject({ pinyin: "Xībānyárén", es: "español (nacionalidad)", lesson: "1" });
    expect(wordOf("中文")?.es).toBe("chino (idioma)");
    expect(wordOf("西班牙语")?.es).toBe("español (idioma)");
  });
});

describe("lesson validation", () => {
  const word = (id: string, hanzi = "你") => ({ id, hanzi, pinyin: "nǐ", es: "tú" });

  it("reads the lesson number from the folder name", () => {
    expect(lessonNumber("lección 1")).toBe(1);
    expect(lessonNumber("Lección 12")).toBe(12);
    expect(lessonNumber("leccion-3")).toBe(3);
    expect(lessonNumber("leccio\u0301n 4")).toBe(4); // «ó» written as o + combining accent
    expect(lessonNumber("lección 0")).toBeNull();
    expect(lessonNumber("2026-11-03")).toBeNull();
    expect(lessonNumber("tema 1")).toBeNull();
  });

  it("orders lessons by number (10 after 9) and takes the lesson from the folder", () => {
    const result = sanitizeLessons({
      lessons: [
        { folder: "lección 10", vocab: [word("c", "们")] },
        { folder: "lección 9", vocab: [word("b", "好")] },
        { folder: "lección 1", vocab: [word("a")] },
      ],
      ignored: [],
    });
    expect(result.issues).toEqual([]);
    expect(result.lessons.map((l) => [l.id, l.number, l.folder, l.words.map((w) => w.id)])).toEqual([
      ["1", 1, "lección 1", ["a"]],
      ["9", 9, "lección 9", ["b"]],
      ["10", 10, "lección 10", ["c"]],
    ]);
    expect(result.entries[1]).toEqual({ id: "b", hanzi: "好", pinyin: "nǐ", es: "tú", lesson: "9" });
  });

  it("reports bad folders, missing files, stray files and repeated ids instead of crashing", () => {
    const result = sanitizeLessons({
      lessons: [
        { folder: "clase 3", vocab: [word("x")] },
        { folder: "lección 2", vocab: null },
        { folder: "lección 3", vocab: [word("a"), word("a"), word("ni.hao"), { id: "z", hanzi: "abc", pinyin: "a", es: "b" }, 3] },
        { folder: "Leccion 3", vocab: [word("y")] },
        { folder: "lección 4", vocab: [word("a"), word("c")] },
        { folder: "lección 5", vocab: { not: "a list" } },
      ],
      ignored: ["vocab.json", "lección 3/notas.txt"],
    });
    expect(result.lessons.map((l) => l.folder)).toEqual(["lección 3", "lección 4"]);
    expect(result.entries.map((w) => `${w.lesson}:${w.id}`)).toEqual(["3:a", "4:c"]);
    const text = result.issues.map((i) => i.message).join("\n");
    expect(text).toContain("data/vocab.json se ignora");
    expect(text).toContain("data/lección 3/notas.txt se ignora");
    expect(text).toContain("data/clase 3/: el nombre de la carpeta");
    expect(text).toContain("data/lección 2/vocab.json no existe");
    expect(text).toContain("data/Leccion 3/: ya existe la carpeta «lección 3»");
    expect(text).toContain('el id "a" ya existe en esta lección');
    expect(text).toContain('el id "a" ya existe en lección 3/vocab.json');
    expect(text).toContain('el id "ni.hao" solo puede tener');
    expect(text).toContain("no contiene caracteres chinos");
    expect(text).toContain("lección 5/vocab.json debe ser una lista");
  });

  it("validates each lesson's exercises against that lesson's words", () => {
    const lessons = sanitizeLessons({
      lessons: [
        { folder: "lección 1", vocab: [word("ni")] },
        { folder: "lección 2", vocab: [word("hao", "好")] },
      ],
      ignored: [],
    }).lessons;
    const set = { examples: [{ zh: ["你", "好"], pinyin: "nǐ hǎo", es: "hola" }], exercises: [{ type: "fill", example: 5 }, { type: "nope" }, { type: "fill", example: 0 }] };
    const result = sanitizeAllExercises({ "lección 1": { version: 1, words: { ni: set, hao: set, ghost: set } } }, lessons);
    expect(Object.keys(result.file.words)).toEqual(["ni"]);
    expect(result.file.words.ni.exercises).toEqual([{ type: "fill", example: 0, blank: "你", distractors: undefined }]);
    expect(result.missing).toEqual(["hao"]);
    const text = result.issues.map((i) => `${i.level}: ${i.message}`).join("\n");
    expect(text).toContain('warning: lección 1/exercises.json: "hao" es una palabra de la lección 2');
    expect(text).toContain('warning: lección 1/exercises.json: "ghost" no existe');
    expect(text).toContain('error: lección 1/exercises.json → ni, ejercicio 0: "example" (5) no existe');
    expect(text).toContain('error: lección 1/exercises.json → ni, ejercicio 1: tipo desconocido "nope"');
    expect(text).toContain("info: lección 2/exercises.json todavía no existe");
  });

  it("validates the phrases: known words only, one translation, the lesson of the newest word", () => {
    const lessons = sanitizeLessons({
      lessons: [
        { folder: "lección 1", vocab: [word("ni"), word("shi", "是")] },
        { folder: "lección 2", vocab: [word("hao", "好")] },
      ],
      ignored: [],
    }).lessons;
    const phrase = (zh: string[], extra: object = { es: "Tú eres." }) => ({ zh, pinyin: "x", source: "tatoeba:1", ...extra });
    const result = sanitizeAllPhrases(
      {
        "lección 1": {
          version: 1,
          phrases: [
            phrase(["你", "是", "。"]),
            phrase(["你", "是", "好", "。"], { en: "You are good." }),
            phrase(["你", "是", "！"]), // the same sentence again
            phrase(["你", "们", "是", "。"]),
            phrase(["你", "是"], { es: "a", en: "b" }),
            phrase("你是" as never),
          ],
        },
        "lección 2": { phrases: "no" },
      },
      lessons,
    );
    expect(result.phrases).toEqual([
      { zh: ["你", "是", "。"], pinyin: "x", translation: "Tú eres.", lang: "es", source: "tatoeba:1", words: ["ni", "shi"], lesson: "1" },
      { zh: ["你", "是", "好", "。"], pinyin: "x", translation: "You are good.", lang: "en", source: "tatoeba:1", words: ["ni", "shi", "hao"], lesson: "2" },
    ]);
    const text = result.issues.map((i) => `${i.level}: ${i.message}`).join("\n");
    expect(text).toContain("info: lección 1/phrases.json: 1 frases usan palabras que ya no están en el vocabulario (们)");
    expect(text).toContain('error: lección 1/phrases.json, frase 5: necesita una traducción, "es" o "en" (solo una)');
    expect(text).toContain('error: lección 1/phrases.json, frase 6: "zh" debe ser una lista');
    expect(text).toContain('error: lección 2/phrases.json debe tener la forma { "version": 1, "phrases"');
    expect(sanitizeAllPhrases({}, lessons)).toEqual({ phrases: [], issues: [] });
  });

  it("rejects an exercises.json with the wrong shape", () => {
    const lesson = { folder: "lección 1", words: [] };
    expect(sanitizeExercises([], lesson).issues[0].message).toContain('debe tener la forma { "version": 1, "words"');
  });
});

describe("text for the data files", () => {
  it("formats vocab lines like the hand-written files", () => {
    const ni = { id: "ni-hao", hanzi: "你好", pinyin: "nǐ hǎo", es: "hola" };
    expect(vocabLine(ni)).toBe('{ "id": "ni-hao", "hanzi": "你好", "pinyin": "nǐ hǎo", "es": "hola" }');
    expect(JSON.parse(vocabLine(ni))).toEqual(ni);
    expect(suggestId("Xībānyá yǔ")).toBe("xibanya-yu");
  });
});
