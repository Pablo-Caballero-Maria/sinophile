"use client";
/**
 * /practicar (?l=lessons) — the practice screen: the lessons and the two modes
 * (components/practice/PracticeSetup.tsx). A lesson's page links here with its lesson.
 */
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PracticeSetup } from "@/components/practice/PracticeSetup";
import { PageHeader, Skeleton } from "@/components/ui/UI";

function Setup() {
  const lessons = useSearchParams().get("l");
  return <PracticeSetup key={lessons} urlLessons={lessons?.split(",").filter(Boolean) ?? null} />;
}

export default function PracticePage() {
  return (
    <div className="animate-fade-in">
      <PageHeader title="Practicar" />
      <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
        <Setup />
      </Suspense>
    </div>
  );
}
