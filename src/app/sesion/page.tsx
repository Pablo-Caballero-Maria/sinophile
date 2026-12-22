"use client";
/**
 * /sesion?modo=clase|infinito|escritura&l=lessons&id=words&contenido=words|sentences — a practice
 * session with the choices of the practice screen (lib/exercises/config.ts: what's missing is the
 * default).
 */
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { SessionRunner } from "@/components/session/Player";
import { Skeleton } from "@/components/ui/UI";
import { useReady } from "@/lib/account/client";
import { useExercises, usePhrases } from "@/lib/data/remote";
import { VOCAB } from "@/lib/data/vocab";
import { parsePracticeQuery } from "@/lib/exercises/config";
import { allSentences } from "@/lib/exercises/pool";

function SessionSkeleton() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6" aria-busy>
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-8" />
        <Skeleton className="h-4 flex-1 rounded-full" />
      </div>
      <Skeleton className="mt-8 h-7 w-2/3" />
      <Skeleton className="mx-auto mt-8 h-32 w-32 rounded-3xl" />
      <div className="mt-8 grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

function SessionLoader() {
  const sp = useSearchParams();
  const config = useMemo(() => parsePracticeQuery(new URLSearchParams(sp.toString())), [sp]);
  const ready = useReady();
  const exercises = useExercises();
  // "Modo clase" is made of the lessons' exercises.json; the real phrases are for the flashcards.
  const phrases = usePhrases(config.mode === "infinito" && config.contents.includes("sentences"));
  const [run, setRun] = useState(0);
  const sets = exercises.data?.file.words;
  const sentences = useMemo(
    () => (sets ? allSentences(sets, phrases.data?.phrases ?? [], VOCAB) : []),
    [sets, phrases.data],
  );
  if (!ready || exercises.loading || phrases.loading) return <SessionSkeleton />;
  return (
    <SessionRunner
      key={`${sp.toString()}#${run}`}
      config={config}
      sets={sets ?? {}}
      sentences={sentences}
      onRestart={() => setRun((r) => r + 1)}
    />
  );
}

export default function SessionPage() {
  return (
    <Suspense fallback={<SessionSkeleton />}>
      <SessionLoader />
    </Suspense>
  );
}
