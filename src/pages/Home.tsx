import type { PageProps } from "@/app";
import { VocabSummary } from "@/components/home/VocabSummary";
import { Icon } from "@/components/ui/icons";
import { ButtonLink, Card, EmptyState, SectionTitle } from "@/components/ui/UI";
import status from "@/generated/status.json";
import { useAccount, useReady, type AccountState } from "@/lib/account/client";
import { LESSONS } from "@/lib/data/vocab";
import { lessonTally } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";

/** The way to the practice screen, where the lessons and the mode are chosen. */
function PracticeCard() {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand text-white">
          <Icon name="shuffle" />
        </span>
        <h2 className="text-lg font-extrabold">Practicar</h2>
      </div>
      <ButtonLink href="/practicar" size="lg" full>
        Empezar
      </ButtonLink>
    </Card>
  );
}

/** Reminds guests (and offline starts) that nothing is saved. */
function GuestNotice({ status }: Pick<AccountState, "status">) {
  if (status === "user" || status === "loading") return null;
  const offline = status === "offline";
  return (
    <a
      href="/cuenta"
      className="mb-4 flex items-center gap-3 rounded-2xl border-2 border-sky/40 bg-sky-soft p-3 text-sm"
    >
      <Icon name={offline ? "triangle-alert" : "user-round"} className="shrink-0 text-sky" />
      <span>
        <b className="block">{offline ? "Sin conexión con el servidor" : "Estás en modo invitado"}</b>
        <span className="text-muted">
          {offline
            ? "Puedes practicar, pero tu progreso no se guardará."
            : "Puedes practicar todo, pero tu progreso no se guardará. Entra o crea una cuenta para conservarlo."}
        </span>
      </span>
    </a>
  );
}

function LessonLinks() {
  const ready = useReady();
  const progress = useProgress();
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {LESSONS.map((lesson) => {
        const practised = ready ? lessonTally(progress, lesson).practised : 0;
        return (
          <li key={lesson.id}>
            <a
              href={`/leccion?id=${lesson.id}`}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 hover:bg-surface-2"
              aria-label={`Lección ${lesson.number}`}
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-surface-2 text-xl font-black">
                {lesson.number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Lección {lesson.number}</span>
                <span className="block text-sm text-muted">
                  {`${lesson.words.length} palabras${practised ? ` · ${practised} practicadas` : ""}`}
                </span>
              </span>
              <Icon name="chevron-right" size={18} className="text-muted" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export default function HomePage(_: PageProps) {
  const account = useAccount();

  if (LESSONS.length === 0) {
    return (
      <EmptyState icon="📒" title="Aún no hay vocabulario">
        Crea en GitHub una carpeta por clase, <code>data/lección 1/</code>, <code>data/lección 2/</code>…, con
        su <code>vocab.json</code>, y la app se actualizará sola.
      </EmptyState>
    );
  }

  return (
    <>
      {status.vocabIssues > 0 && (
        <a
          href="/ajustes#datos"
          className="mb-4 flex items-center gap-2 rounded-2xl bg-gold-soft p-3 text-sm font-semibold text-gold-strong"
        >
          <Icon name="triangle-alert" size={18} />
          {`El vocabulario tiene ${status.vocabIssues} problema(s). Toca para verlos.`}
        </a>
      )}

      <GuestNotice status={account.status} />

      <PracticeCard />

      <SectionTitle>Tu vocabulario</SectionTitle>
      <VocabSummary />

      <SectionTitle action={<span className="text-sm text-muted">{LESSONS.length} lecciones</span>}>
        Tus lecciones
      </SectionTitle>
      <LessonLinks />
    </>
  );
}
