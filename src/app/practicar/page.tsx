"use client";
/**
 * /practicar (?l=lessons, ?id=words) — the practice screen: what the practice includes, then
 * "Empezar" (components/practice/PracticeSetup.tsx). A lesson's or a word's page links here with it.
 */
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PracticeSetup } from "@/components/practice/PracticeSetup";
import { PageHeader, Skeleton } from "@/components/ui/UI";

const list = (value: string | null) => (value ? value.split(",").filter(Boolean) : []);

function Setup() {
  const sp = useSearchParams();
  const lessons = sp.get("l");
  return (
    <PracticeSetup
      key={sp.toString()}
      urlLessons={lessons === null ? null : list(lessons)}
      words={list(sp.get("id"))}
    />
  );
}

export default function PracticePage() {
  return (
    <div className="animate-fade-in">
      <PageHeader title="Practicar" subtitle="Elige qué entra en los ejercicios" />
      <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
        <Setup />
      </Suspense>
    </div>
  );
}
