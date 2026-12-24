/**
 * /sesion?modo=clase|infinito&l=lessons&contenido=words|sentences — a practice session with the
 * choices of the practice screen (lib/exercises/config.ts: what's missing is the default).
 */
import { useMemo, useState } from "preact/hooks";
import type { PageProps } from "@/app";
import { SessionRunner } from "@/components/session/Player";
import { Skeleton } from "@/components/ui/UI";
import { useReady } from "@/lib/account/client";
import { useSessionContent } from "@/lib/data/content";
import { parsePracticeQuery } from "@/lib/exercises/config";

/** The shape of a session, until the account and the data come (only when the app starts here). */
function SessionSkeleton() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6" aria-busy="true">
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

export default function SessionPage({ params }: PageProps) {
  const config = useMemo(() => parsePracticeQuery(params), [params]);
  const ready = useReady();
  // "Modo clase" is made of the lessons' exercises.json; the real phrases are for the flashcards.
  const content = useSessionContent(config.mode === "infinito" && config.contents.includes("sentences"));
  const [run, setRun] = useState(0);
  if (!ready || !content) return <SessionSkeleton />;
  return <SessionRunner key={run} config={config} content={content} onRestart={() => setRun((r) => r + 1)} />;
}
