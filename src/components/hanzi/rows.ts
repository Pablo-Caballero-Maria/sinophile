/** The rows of the lists of words (a lesson's, the dictionary's), as markup: see markup.ts. */
import { esc, hanziHtml, pinyinHtml, smallSpeakerHtml } from "./markup";

export interface WordRow {
  hanzi: string;
  pinyin: string;
  meaning: string;
  href: string;
  /** The row's own id, to come back to it. */
  id?: string;
  /** How often it has been answered right ("8/10"). */
  tally?: string;
}

/** `lines`: how many the meaning may take. */
export const wordRowHtml = ({ hanzi, pinyin, meaning, href, id, tally }: WordRow, lines: 1 | 2): string =>
  `<li${id ? ` id="${esc(id)}"` : ""} class="flex scroll-mt-32 items-center gap-3 rounded-2xl border border-line bg-surface p-3">` +
  smallSpeakerHtml(hanzi) +
  `<a href="${esc(href)}" class="icon-chevron flex min-w-0 flex-1 items-center gap-3">` +
  `<span lang="zh-CN" class="tones shrink-0 font-hanzi text-2xl">${hanziHtml(hanzi, pinyin)}</span>` +
  `<span class="min-w-0 flex-1"><span class="tones block text-sm font-semibold">${pinyinHtml(pinyin)}</span>` +
  `<span class="${lines === 1 ? "block truncate" : "line-clamp-2"} text-sm text-muted">${esc(meaning)}</span></span>` +
  (tally
    ? `<span class="shrink-0 text-xs text-muted tabular-nums" title="Aciertos / respuestas">${tally}</span>`
    : "") +
  "</a></li>";

/** The style of the element with a list of them: rows out of sight aren't laid out until they come near. */
export const ROWS_CLASS =
  "flex flex-col gap-2 [&>li]:[contain-intrinsic-size:auto_40px] [&>li]:[content-visibility:auto]";
