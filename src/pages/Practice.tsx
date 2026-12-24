/**
 * /practicar (?l=lessons) — the practice screen: the lessons and the two modes
 * (components/practice/PracticeSetup.tsx). A lesson's page links here with its lesson.
 */
import type { PageProps } from "@/app";
import { PracticeSetup } from "@/components/practice/PracticeSetup";
import { PageHeader } from "@/components/ui/UI";

export default function PracticePage({ params }: PageProps) {
  return (
    <>
      <PageHeader title="Practicar" />
      <PracticeSetup urlLessons={params.get("l")?.split(",").filter(Boolean) ?? null} />
    </>
  );
}
