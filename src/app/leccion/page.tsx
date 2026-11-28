"use client";
import { ChevronRight, Infinity as InfinityIcon, Layers, PenLine, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Hanzi, Pinyin, SpeakButton, wordHref } from "@/components/Hanzi";
import { SilentModeCheckbox } from "@/components/SilentMode";
import {
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionTitle,
  Skeleton,
  Stars,
} from "@/components/UI";
import { LESSON_BY_ID } from "@/lib/data/vocab";
import type { SessionMode } from "@/lib/exercises/types";
import { lessonMastery, lessonStars, wordMastery } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import { useReady } from "@/lib/account/client";

/** The practice modes, with this lesson's words (their options are on the home page). */
const MODES: { modo: SessionMode; label: string; icon: LucideIcon; color: string }[] = [
  { modo: "infinito", label: "Infinito", icon: InfinityIcon, color: "text-brand" },
  { modo: "tarjetas", label: "Tarjetas", icon: Layers, color: "text-accent-orange" },
  { modo: "escritura", label: "Escritura", icon: PenLine, color: "text-ok" },
];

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

  const mastery = lessonMastery(progress, lesson);
  return (
    <div className="animate-fade-in">
      <PageHeader back="/" title={`Lección ${lesson.number}`} subtitle={`${lesson.words.length} palabras`} />
      <Card className="flex flex-col gap-3">
        {ready ? (
          <div className="flex items-center gap-3">
            <Stars count={lessonStars(progress, lesson)} />
            <ProgressBar value={mastery} className="flex-1" barClassName="bg-gold" />
            <span className="text-sm font-bold text-muted">{Math.round(mastery * 100)}%</span>
          </div>
        ) : (
          <Skeleton className="h-5" />
        )}
        <SilentModeCheckbox />
        <ButtonLink href={`/sesion?modo=leccion&l=${lesson.id}`} size="lg" full>
          Practicar lección
        </ButtonLink>
        <div className="grid grid-cols-3 gap-2">
          {MODES.map(({ modo, label, icon: Icon, color }) => (
            <Link
              key={modo}
              href={`/sesion?modo=${modo}&l=${lesson.id}`}
              className="flex flex-col items-center gap-1 rounded-2xl border border-line py-3 text-xs font-bold hover:bg-surface-2"
            >
              <Icon size={22} className={color} />
              {label}
            </Link>
          ))}
        </div>
      </Card>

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
              {ready && (
                <ProgressBar
                  value={wordMastery(progress, w.id)}
                  className="h-2 w-14"
                  barClassName="bg-gold"
                />
              )}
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
