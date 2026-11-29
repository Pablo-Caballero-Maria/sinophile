"use client";
import { ChevronRight, Shuffle, SlidersHorizontal, TriangleAlert, UserRound } from "lucide-react";
import Link from "next/link";
import { LESSONS, VOCAB_ISSUES } from "@/lib/data/vocab";
import { practiceQuery } from "@/lib/exercises/config";
import { lessonTally } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import { useSettings } from "@/lib/settings/store";
import { useAccount, useReady, type AccountState } from "@/lib/account/client";
import { SilentModeCheckbox } from "@/components/settings/SilentMode";
import { VocabSummary } from "@/components/home/VocabSummary";
import { ButtonLink, Card, EmptyState, SectionTitle, Skeleton } from "@/components/ui/UI";

/** The one practice mode: straight in with the last choices, or to the practice screen to change them. */
function PracticeCard() {
  const practice = useSettings((s) => s.practice);
  const lessons = practice.lessons.length
    ? `${practice.lessons.length === 1 ? "La lección" : "Las lecciones"} ${practice.lessons.join(", ")}`
    : "Todas tus lecciones";
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand text-white">
          <Shuffle size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold">Practicar</h2>
          <p className="text-sm text-muted">
            Ejercicios al azar y sin fin de lo que elijas: palabras o frases, leer, escribir, escuchar,
            traducir, pinyin… {lessons}.
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <ButtonLink
          href={`/sesion?${practiceQuery({ ...practice, words: [] })}`}
          size="lg"
          className="flex-1"
        >
          Empezar
        </ButtonLink>
        <ButtonLink href="/practicar" variant="secondary" size="lg" className="flex-1">
          <SlidersHorizontal size={20} /> Elegir los ejercicios
        </ButtonLink>
      </div>
    </Card>
  );
}

/** Reminds guests (and offline starts) that nothing is saved. */
function GuestNotice({ account }: { account: AccountState }) {
  if (account.status === "user" || account.status === "loading") return null;
  const [Icon, title, text] =
    account.status === "offline"
      ? [TriangleAlert, "Sin conexión con el servidor", "Puedes practicar, pero tu progreso no se guardará."]
      : [
          UserRound,
          "Estás en modo invitado",
          "Puedes practicar todo, pero tu progreso no se guardará. Entra o crea una cuenta para conservarlo.",
        ];
  return (
    <Link
      href="/cuenta"
      className="mb-4 flex items-center gap-3 rounded-2xl border-2 border-sky/40 bg-sky-soft p-3 text-sm"
    >
      <Icon size={24} className="shrink-0 text-sky" />
      <span>
        <b className="block">{title}</b>
        <span className="text-muted">{text}</span>
      </span>
    </Link>
  );
}

export default function HomePage() {
  const ready = useReady();
  const account = useAccount();
  const progress = useProgress();

  if (LESSONS.length === 0) {
    return (
      <EmptyState icon="📒" title="Aún no hay vocabulario">
        Crea en GitHub una carpeta por clase, <code>data/lección 1/</code>, <code>data/lección 2/</code>…, con
        su <code>vocab.json</code>, y la app se actualizará sola.
      </EmptyState>
    );
  }

  return (
    <div className="animate-fade-in">
      {VOCAB_ISSUES.length > 0 && (
        <Link
          href="/ajustes#datos"
          className="mb-4 flex items-center gap-2 rounded-2xl bg-gold-soft p-3 text-sm font-semibold text-gold-strong"
        >
          <TriangleAlert size={18} /> El vocabulario tiene {VOCAB_ISSUES.length} problema(s). Toca para
          verlos.
        </Link>
      )}

      <GuestNotice account={account} />

      {ready ? <PracticeCard /> : <Skeleton className="h-44 rounded-3xl" />}

      <SilentModeCheckbox className="mt-3" />

      <SectionTitle>Tu vocabulario</SectionTitle>
      <VocabSummary />

      <SectionTitle action={<span className="text-sm text-muted">{LESSONS.length} lecciones</span>}>
        Tus lecciones
      </SectionTitle>
      <ul className="grid gap-2 sm:grid-cols-2">
        {LESSONS.map((lesson) => {
          const practised = lessonTally(progress, lesson).practised;
          return (
            <li key={lesson.id}>
              <Link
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
                    {lesson.words.length} palabras
                    {ready && practised > 0 && ` · ${practised} practicadas`}
                  </span>
                </span>
                <ChevronRight size={18} className="text-muted" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
