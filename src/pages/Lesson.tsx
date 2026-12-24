import type { PageProps } from "@/app";
import { ROWS_CLASS, wordRowHtml } from "@/components/hanzi/rows";
import { Icon } from "@/components/ui/icons";
import { ButtonLink, EmptyState, PageHeader, SectionTitle } from "@/components/ui/UI";
import { LESSON_BY_ID } from "@/lib/data/vocab";
import { wordHref } from "@/lib/links";
import { lessonTally, wordTally } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import type { Lesson } from "@/lib/types";

/** The lesson's words, each with how often it has been answered right (once it has). */
function Words({ lesson }: { lesson: Lesson }) {
  const progress = useProgress();
  const html = lesson.words
    .map(({ id, hanzi, pinyin, es }) => {
      const { answered, correct } = wordTally(progress, id);
      const tally = answered ? `${correct}/${answered}` : undefined;
      return wordRowHtml({ hanzi, pinyin, meaning: es, href: wordHref(hanzi, id), tally }, 1);
    })
    .join("");
  return <ul className={ROWS_CLASS} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function LessonPage({ params }: PageProps) {
  const lesson = LESSON_BY_ID.get(params.get("id") ?? "");
  const progress = useProgress();

  if (!lesson)
    return (
      <EmptyState icon="🔍" title="Lección no encontrada">
        <a href="/" className="text-sky underline">
          Volver al inicio
        </a>
      </EmptyState>
    );

  const { practised } = lessonTally(progress, lesson);
  return (
    <>
      <PageHeader
        back="/"
        title={`Lección ${lesson.number}`}
        subtitle={`${lesson.words.length} palabras${practised ? ` · ${practised} practicadas` : ""}`}
      />
      <ButtonLink href={`/practicar?l=${lesson.id}`} size="lg" full>
        <Icon name="shuffle" size={20} /> Practicar esta lección
      </ButtonLink>

      <SectionTitle>Palabras</SectionTitle>
      <Words lesson={lesson} />
    </>
  );
}
