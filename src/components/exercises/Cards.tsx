"use client";
/**
 * The flashcards of "modo infinito": a word or a sentence in Spanish, and on turning it the hanzi
 * and the pinyin. Nothing is graded: turn it, look and on to the next one (Enter does both).
 */
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import type { Exercise } from "@/lib/exercises/types";
import { sourceCredit } from "@/lib/phrases/sources";
import { useSettings } from "@/lib/settings/store";
import { Hanzi, Pinyin, SpeakButton } from "@/components/hanzi/Hanzi";
import { cn } from "@/components/ui/UI";
import { CheckFooter, type ExerciseProps } from "./Common";

type Flashcard = Extract<Exercise, { type: "flashcard" }>;

/** Where a real phrase comes from, linked (the sources' licences ask for it); nothing for the lessons' own. */
function SourceCredit({ source }: { source: string }) {
  const credit = sourceCredit(source);
  if (!credit) return null;
  return (
    <a
      href={credit.href}
      target="_blank"
      rel="noopener noreferrer"
      title={credit.license}
      className="inline-flex items-center gap-1 text-xs font-semibold text-muted underline"
    >
      Fuente: {credit.label} <ExternalLink size={12} aria-hidden />
    </a>
  );
}

const FACE =
  "col-start-1 row-start-1 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-b-[6px] border-line bg-surface p-6 backface-hidden";

export function FlashcardExercise({ exercise: ex, onPractice }: ExerciseProps<Flashcard>) {
  const [flipped, setFlipped] = useState(false);
  const autoplay = useSettings((s) => s.autoplayAudio);
  const long = ex.hanzi.length > 4;
  return (
    <>
      <button
        type="button"
        onClick={() => setFlipped(true)}
        disabled={flipped}
        aria-label={flipped ? undefined : `${ex.meaning}. Girar la tarjeta`}
        className="block w-full perspective-distant"
      >
        <span
          className={cn(
            "grid min-h-80 transition-transform duration-500 transform-3d motion-reduce:transition-none",
            flipped && "rotate-y-180",
          )}
        >
          <span aria-hidden={flipped} className={FACE}>
            <span className={cn("font-bold", long ? "text-2xl" : "text-3xl")}>{ex.meaning}</span>
          </span>
          {/* The answer isn't on the page until the card turns. */}
          <span className={cn(FACE, "rotate-y-180")}>
            {flipped && (
              <>
                <Hanzi
                  text={ex.hanzi}
                  pinyin={ex.pinyin}
                  className={long ? "text-4xl leading-relaxed" : "text-7xl"}
                />
                <Pinyin text={ex.pinyin} className={cn("font-semibold", long ? "text-lg" : "text-2xl")} />
              </>
            )}
          </span>
        </span>
      </button>
      {flipped && (
        <div className="mt-4 flex animate-fade-in flex-col items-center gap-3">
          <SpeakButton text={ex.hanzi} size="sm" autoPlay={autoplay} />
          {ex.source && <SourceCredit source={ex.source} />}
        </div>
      )}
      <CheckFooter
        disabled={false}
        answered={false}
        label={flipped ? "Siguiente" : "Girar"}
        onCheck={flipped ? onPractice : () => setFlipped(true)}
      />
    </>
  );
}
