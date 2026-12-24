/**
 * Chinese as markup: tone-coloured hanzi and pinyin, speaker buttons and sentences whose words can
 * be touched. It's text, not components: a page shows hundreds of them and the browser makes
 * them all in one go, without anything to keep track of afterwards.
 *
 * - Tone colours and speaker buttons follow the settings through CSS (styles.css: html[data-plain]
 *   and html[data-silent]), so changing one draws nothing again.
 * - Touching a speaker or a word is handled here, once for the whole document.
 */
import { vocabByHanzi } from "@/lib/data/vocab";
import { charTones, segmentPinyin, type Tone } from "@/lib/pinyin";
import { speak } from "@/lib/speech";
import { hasHan, isPunctuation } from "@/lib/text";
import { iconHtml } from "@/components/ui/icons";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
/** Text to put inside markup, or inside an attribute between double quotes. */
export const esc = (text: string): string => text.replace(/[&<>"]/g, (c) => ENTITIES[c]!);

const TONE_CLASS: Record<Tone, string> = {
  1: "text-tone-1",
  2: "text-tone-2",
  3: "text-tone-3",
  4: "text-tone-4",
  5: "text-tone-5",
};
const toned = (text: string, tone: Tone) => `<span class="${TONE_CLASS[tone]}">${esc(text)}</span>`;

/** The same texts appear on many pages: each is worked out once. */
function remembered(make: (text: string, other: string) => string) {
  const made = new Map<string, string>();
  return (text: string, other = ""): string => {
    const key = `${text}\n${other}`;
    let html = made.get(key);
    if (html === undefined) made.set(key, (html = make(text, other)));
    return html;
  };
}

/** Pinyin with each syllable coloured by its tone (inside an element with the class `tones`). */
export const pinyinHtml = remembered((text) =>
  segmentPinyin(text)
    .map((s) => (s.tone ? toned(s.text, s.tone) : esc(s.text)))
    .join(""),
);

/** Hanzi with each character coloured by the tone it has in `pinyin`. */
export const hanziHtml = remembered((text, pinyin) => {
  const tones = pinyin ? charTones(text, pinyin) : null;
  if (!tones) return esc(text);
  let i = 0;
  return [...text].map((char) => (hasHan(char) ? toned(char, tones[i++]!) : esc(char))).join("");
});

/* ───────────── speaker buttons ───────────── */

export type SpeakerSize = "sm" | "md" | "lg";
const SPEAKER_BOX: Record<SpeakerSize, string> = { sm: "h-9 w-9", md: "h-12 w-12", lg: "h-20 w-20" };
const SPEAKER_ICON: Record<SpeakerSize, number> = { sm: 18, md: 22, lg: 36 };

/** What's inside a speaker (an element with `data-speaker`): the button and, if `slow`, the turtle's. */
export const speakerHtml = (text: string, size: SpeakerSize = "md", slow = true): string =>
  `<button type="button" data-say="${esc(text)}" aria-label="Escuchar" class="grid place-items-center rounded-2xl border-b-4 border-sky-strong bg-sky text-white active:translate-y-[2px] active:border-b-2 ${SPEAKER_BOX[size]}">${iconHtml("volume-2", SPEAKER_ICON[size])}</button>` +
  (slow
    ? `<button type="button" data-say="${esc(text)}" data-slow aria-label="Escuchar despacio" class="grid place-items-center rounded-2xl border-2 border-b-4 border-line bg-surface text-sky active:translate-y-[2px] ${size === "lg" ? "h-14 w-14" : "h-9 w-9"}">${iconHtml("turtle", size === "lg" ? 26 : 18)}</button>`
    : "");

/** The small one alone, light enough for hundreds of them in a list: its icon is in the styles. */
export const smallSpeakerHtml = (text: string): string =>
  `<button type="button" data-speaker data-say="${esc(text)}" aria-label="Escuchar" class="icon-speaker h-9 w-9 shrink-0 rounded-2xl border-b-4 border-sky-strong bg-sky text-white active:translate-y-[2px] active:border-b-2"></button>`;

export const SPEAKER_CLASS = "inline-flex items-center gap-2";

/* ───────────── sentences ───────────── */

export interface SentenceOptions {
  /** The position of the token left blank, and what fills it. */
  blank?: number;
  filled?: string;
  /** A token to tell apart. */
  highlight?: string;
}

/** A sentence whose known words open a small popover with their pinyin and meaning. */
export function sentenceHtml(
  tokens: readonly string[],
  { blank, filled, highlight }: SentenceOptions = {},
): string {
  return tokens
    .map((token, i) => {
      if (i === blank)
        return `<span class="mx-1 inline-block min-w-[2.5em] border-b-4 text-center ${filled ? "border-sky text-sky" : "border-line text-transparent"}">${esc(filled ?? "＿")}</span>`;
      const brand = token === highlight ? "text-brand" : "";
      if (isPunctuation(token) || !vocabByHanzi(token)) return `<span class="${brand}">${esc(token)}</span>`;
      return `<span class="relative inline-block"><button type="button" data-word="${esc(token)}" class="rounded underline decoration-line decoration-dotted underline-offset-[6px] ${brand}"><span lang="zh-CN" class="font-hanzi">${esc(token)}</span></button></span>`;
    })
    .join("");
}

function togglePopover(button: HTMLElement) {
  if (button.nextElementSibling) return button.nextElementSibling.remove();
  const word = vocabByHanzi(button.dataset.word!);
  if (!word) return;
  button.insertAdjacentHTML(
    "afterend",
    `<span class="absolute top-full left-1/2 z-20 mt-1 w-max max-w-[12rem] -translate-x-1/2 animate-pop rounded-xl border border-line bg-surface px-3 py-1.5 text-center text-sm font-normal shadow-lg"><span class="tones block font-semibold">${pinyinHtml(word.pinyin)}</span><span class="block text-muted">${esc(word.es)}</span></span>`,
  );
}

/* ───────────── touching them ───────────── */

if (typeof document !== "undefined")
  document.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLElement>("[data-say], [data-word]");
    if (!button) return;
    if (button.dataset.word) return togglePopover(button);
    button.classList.add("animate-pulse");
    void speak(button.dataset.say!, { slow: "slow" in button.dataset }).finally(() =>
      button.classList.remove("animate-pulse"),
    );
  });
