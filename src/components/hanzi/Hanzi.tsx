/** Components for showing Chinese: tone-coloured hanzi & pinyin, audio, stroke order, sentences. */
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { useResource } from "@/lib/resource";
import { speak } from "@/lib/speech";
import { strokesOf, type StrokeData } from "@/lib/strokes";
import type { Sentence } from "@/lib/types";
import { cn, Skeleton } from "@/components/ui/UI";
import {
  hanziHtml,
  pinyinHtml,
  sentenceHtml,
  SPEAKER_CLASS,
  speakerHtml,
  type SentenceOptions,
  type SpeakerSize,
} from "./markup";
import { animateStrokes, characterHtml, strokeOrderHtml } from "./strokes";

/** Hanzi text, coloured per character by tone when pinyin is given (and the setting is on). */
export function Hanzi({
  text,
  pinyin,
  colored = true,
  className,
}: {
  text: string;
  pinyin?: string;
  colored?: boolean;
  className?: string;
}) {
  return (
    <span
      lang="zh-CN"
      className={cn("font-hanzi", className, "tones")}
      dangerouslySetInnerHTML={{ __html: hanziHtml(text, colored ? pinyin : "") }}
    />
  );
}

/** Pinyin with each syllable coloured by tone (when the setting is on). */
export function Pinyin({
  text,
  colored = true,
  className,
}: {
  text: string;
  colored?: boolean;
  className?: string;
}) {
  if (!colored) return <span className={className}>{text}</span>;
  return <span className={cn(className, "tones")} dangerouslySetInnerHTML={{ __html: pinyinHtml(text) }} />;
}

/** Speaker button (+ optional slow "turtle" button). Hidden in silent mode. */
export function SpeakButton({
  text,
  slow = true,
  size = "md",
  autoPlay = false,
  className,
}: {
  text: string;
  slow?: boolean;
  size?: SpeakerSize;
  autoPlay?: boolean;
  className?: string;
}) {
  useEffect(() => {
    if (autoPlay) void speak(text);
  }, [autoPlay, text]);
  return (
    <span
      data-speaker
      className={cn(SPEAKER_CLASS, className)}
      dangerouslySetInnerHTML={{ __html: speakerHtml(text, size, slow) }}
    />
  );
}

/** 米字格: the classic practice grid behind characters. */
export function RiceGrid({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn("pointer-events-none absolute inset-0 h-full w-full", className)}
      aria-hidden="true"
      dangerouslySetInnerHTML={{
        __html:
          '<g fill="none" stroke="var(--color-line)"><rect x="0.5" y="0.5" width="99" height="99" stroke-width="1" rx="2"/><path stroke-width="0.6" stroke-dasharray="2 2" d="M50 0V100M0 50H100M0 0L100 100M100 0L0 100"/></g>',
      }}
    />
  );
}

/** Static SVG of a character from its stroke data (to compare a drawing with), optionally colouring strokes. */
export function CharacterSvg({
  data,
  colors,
  className,
}: {
  data: StrokeData;
  colors?: string[];
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={className}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: characterHtml(data, colors) }}
    />
  );
}

/** A theme colour's value, for what can't use CSS variables (the drawing canvas). */
export function themeColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim() || "#888";
}

/** Looping stroke-order animation of one character. */
export function StrokeOrder({ char }: { char: string }) {
  const { value: data, error } = useResource(strokesOf(char));
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (data) animateStrokes(box.current!);
  }, [data]);
  return (
    <div className="relative h-[140px] w-[140px] shrink-0">
      <RiceGrid />
      {data ? (
        <div
          ref={box}
          className="absolute inset-0"
          dangerouslySetInnerHTML={{ __html: strokeOrderHtml(data) }}
        />
      ) : error ? (
        <span
          lang="zh-CN"
          className="absolute inset-0 grid place-items-center font-hanzi text-[98px] text-muted"
        >
          {char}
        </span>
      ) : (
        <Skeleton className="absolute inset-2" />
      )}
    </div>
  );
}

/** A Chinese sentence with optional blank, pinyin line, translation and audio. */
export function SentenceView({
  sentence,
  blank,
  filled,
  highlight,
  showPinyin = true,
  showTranslation = true,
  audio = true,
  size = "text-2xl",
  extra,
}: SentenceOptions & {
  sentence: Sentence;
  showPinyin?: boolean;
  showTranslation?: boolean;
  audio?: boolean;
  size?: string;
  extra?: ComponentChildren;
}) {
  return (
    <div className="flex items-start gap-3">
      {audio && <SpeakButton text={sentence.zh.join("")} size="sm" slow={false} className="mt-1" />}
      <div className="min-w-0 flex-1">
        <p
          lang="zh-CN"
          className={cn("font-hanzi leading-relaxed", size)}
          dangerouslySetInnerHTML={{ __html: sentenceHtml(sentence.zh, { blank, filled, highlight }) }}
        />
        {showPinyin && <Pinyin text={sentence.pinyin} className="mt-1 block text-sm text-muted" />}
        {showTranslation && <p className="mt-1 text-muted">{sentence.es}</p>}
        {extra}
      </div>
    </div>
  );
}
