"use client";
import { ChevronRight, Shuffle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Hanzi, Pinyin, SpeakButton } from "@/components/hanzi/Hanzi";
import { ButtonLink, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/UI";
import { LESSON_BY_ID } from "@/lib/data/vocab";
import { wordHref } from "@/lib/links";
import { lessonTally, wordTally, type Tally } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import { useReady } from "@/lib/account/client";

/** How often a word has been answered right, as "8/10" (nothing before the first answer). */
function WordTally({ tally: { answered, correct } }: { tally: Tally }) {
  if (!answered) return null;
  return (
    <span className="shrink-0 text-xs text-muted tabular-nums" title="Aciertos / respuestas">
      {correct}/{answered}
    </span>
  );
}

function LessonView() {
  const id = useSearchParams().get("id") ?? "";
  const lesson = LESSON_BY_ID.get(id);
  const ready = useReady();
  const progress = useProgress();

  if (!lesson)
    return (
      <EmptyState icon="🔍" title="Lección no encontrada">
        <Link href="/" className="text-sky underline">
          Volver al inicio
        </Link>
      </EmptyState>
    );

  const practised = lessonTally(progress, lesson).practised;
  return (
    <div className="animate-fade-in">
      <PageHeader
        back="/"
        title={`Lección ${lesson.number}`}
        subtitle={`${lesson.words.length} palabras${ready && practised ? ` · ${practised} practicadas` : ""}`}
      />
      <ButtonLink href={`/practicar?l=${lesson.id}`} size="lg" full>
        <Shuffle size={20} /> Practicar esta lección
      </ButtonLink>

      <SectionTitle>Palabras</SectionTitle>
      <ul className="flex flex-col gap-2">
        {lesson.words.map((w) => (
          <li key={w.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
            <SpeakButton text={w.hanzi} size="sm" slow={false} />
            <Link href={wordHref(w.hanzi, w.id)} className="flex min-w-0 flex-1 items-center gap-3">
              <Hanzi text={w.hanzi} pinyin={w.pinyin} className="text-2xl" />
              <span className="min-w-0 flex-1">
                <Pinyin text={w.pinyin} className="block text-sm font-semibold" />
                <span className="block truncate text-sm text-muted">{w.es}</span>
              </span>
              {ready && <WordTally tally={wordTally(progress, w.id)} />}
              <ChevronRight size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LessonPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
      <LessonView />
    </Suspense>
  );
}
