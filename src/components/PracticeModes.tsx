"use client";
/**
 * The three practice modes of the home page, with the lessons they practise and their options:
 * infinite mode (words and real phrases until 3 lives are lost), flashcards (of words or of
 * phrases, starting on the face chosen) and hanzi writing (guided, free or both).
 */
import { Infinity as InfinityIcon, Layers, PenLine, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useReady } from "@/lib/account/client";
import { LESSONS } from "@/lib/data/vocab";
import type { CardFront } from "@/lib/exercises/types";
import { useProgress } from "@/lib/progress/store";
import { useSettings } from "@/lib/settings/store";
import { Badge, ButtonLink, Card, cn, Segmented } from "./UI";

type CardContent = "palabras" | "frases";
type WritingStyle = "guiado" | "libre" | "mixto";

/** What each flashcard option shows first (and what the back then reveals), for words and phrases. */
const CARD_FRONT_HELP: Record<CardContent, Record<CardFront | "mezcla", string>> = {
  palabras: {
    es: "Ves la palabra en español; detrás, el hanzi, el pinyin y su pronunciación.",
    hanzi: "Ves el hanzi; detrás, el pinyin, el significado y su pronunciación.",
    pinyin: "Ves el pinyin; detrás, el hanzi, el significado y su pronunciación.",
    audio: "Oyes la palabra; detrás, el hanzi, el pinyin y el significado.",
    mezcla: "Cada tarjeta empieza por una cara distinta (sin audio en modo silencioso).",
  },
  frases: {
    es: "Ves la traducción; detrás, la frase en hanzi, su pinyin y su pronunciación.",
    hanzi: "Ves la frase en hanzi; detrás, el pinyin, la traducción y su pronunciación.",
    pinyin: "Ves el pinyin; detrás, la frase en hanzi, la traducción y su pronunciación.",
    audio: "Oyes la frase; detrás, el hanzi, el pinyin y la traducción.",
    mezcla: "Cada tarjeta empieza por una cara distinta (sin audio en modo silencioso).",
  },
};

/** One mode: its icon, name and description, then its options and its button. */
function ModeCard({
  icon: Icon,
  color,
  title,
  badge,
  description,
  children,
}: {
  icon: LucideIcon;
  color: string;
  title: string;
  badge?: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white", color)}>
          <Icon size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 font-extrabold">
            {title} {badge && <Badge>{badge}</Badge>}
          </h3>
          <p className="text-sm text-muted">{description}</p>
        </div>
      </div>
      {children}
    </Card>
  );
}

/** Which lessons to practise: all of them, or the ones chosen. */
function LessonChips({ scope, onChange }: { scope: string[]; onChange: (scope: string[]) => void }) {
  const chip = (selected: boolean) =>
    cn(
      "shrink-0 rounded-full border-2 px-4 py-1.5 text-sm font-bold",
      selected ? "border-sky bg-sky-soft text-sky" : "border-line",
    );
  const toggle = (id: string) =>
    onChange(scope.includes(id) ? scope.filter((x) => x !== id) : [...scope, id]);
  return (
    <div
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2"
      role="group"
      aria-label="Lecciones que practicar"
    >
      <button
        type="button"
        aria-pressed={scope.length === 0}
        onClick={() => onChange([])}
        className={chip(scope.length === 0)}
      >
        Todas
      </button>
      {LESSONS.map((lesson) => (
        <button
          key={lesson.id}
          type="button"
          aria-pressed={scope.includes(lesson.id)}
          onClick={() => toggle(lesson.id)}
          className={chip(scope.includes(lesson.id))}
        >
          Lección {lesson.number}
        </button>
      ))}
    </div>
  );
}

export function PracticeModes() {
  const ready = useReady();
  const progress = useProgress();
  const silentMode = useSettings((s) => s.silentMode);
  const [scope, setScope] = useState<string[]>([]);
  const [cardContent, setCardContent] = useState<CardContent>("palabras");
  const [cardFront, setCardFront] = useState<CardFront | "mezcla">("mezcla");
  const [writingStyle, setWritingStyle] = useState<WritingStyle>("mixto");
  // The audio face needs sound: in silent mode it's the mix (which then leaves audio out).
  const front = silentMode && cardFront === "audio" ? "mezcla" : cardFront;
  const lessons = scope.length ? `&l=${scope.join(",")}` : "";
  const record = ready ? progress.records.infinite : 0;

  return (
    <div className="flex flex-col gap-3">
      <LessonChips scope={scope} onChange={setScope} />

      <ModeCard
        icon={InfinityIcon}
        color="bg-brand"
        title="Modo infinito"
        badge={record ? `Récord ${record}` : undefined}
        description="Ejercicios de palabras y de frases reales sin fin, hasta perder 3 vidas."
      >
        <ButtonLink href={`/sesion?modo=infinito${lessons}`} full>
          Empezar
        </ButtonLink>
      </ModeCard>

      <ModeCard
        icon={Layers}
        color="bg-accent-orange"
        title="Tarjetas"
        description="Ves una cara de la palabra o de una frase real, la recuerdas y das la vuelta a la tarjeta. Tú decides si te la sabías."
      >
        <Segmented
          label="Qué repasar"
          value={cardContent}
          onChange={setCardContent}
          options={[
            { value: "palabras", label: "Palabras" },
            { value: "frases", label: "Frases" },
          ]}
        />
        <Segmented
          label="Cara con la que empieza"
          value={front}
          onChange={setCardFront}
          options={[
            { value: "es", label: cardContent === "frases" ? "Traducción" : "Español" },
            { value: "hanzi", label: "Hanzi" },
            { value: "pinyin", label: "Pinyin" },
            ...(silentMode ? [] : [{ value: "audio" as const, label: "Audio" }]),
            { value: "mezcla", label: "Mezcla" },
          ]}
        />
        <p className="text-sm text-muted">{CARD_FRONT_HELP[cardContent][front]}</p>
        <ButtonLink
          href={`/sesion?modo=tarjetas${cardContent === "frases" ? "&frases=1" : ""}${front === "mezcla" ? "" : `&cara=${front}`}${lessons}`}
          variant="gold"
          full
        >
          Repasar con tarjetas
        </ButtonLink>
      </ModeCard>

      <ModeCard
        icon={PenLine}
        color="bg-ok"
        title="Escritura de hanzi"
        description={
          <>
            <b className="text-fg">Guiada</b>: trazas sobre la plantilla y se corrige el orden de trazos.{" "}
            <b className="text-fg">Libre</b>: ves la palabra en español, la dibujas de memoria y se te revela
            el hanzi.
          </>
        }
      >
        <Segmented
          label="Tipo de escritura"
          value={writingStyle}
          onChange={setWritingStyle}
          options={[
            { value: "guiado", label: "Guiada" },
            { value: "libre", label: "Libre" },
            { value: "mixto", label: "Ambas" },
          ]}
        />
        <ButtonLink href={`/sesion?modo=escritura&estilo=${writingStyle}${lessons}`} variant="ok" full>
          Escribir
        </ButtonLink>
      </ModeCard>
    </div>
  );
}
