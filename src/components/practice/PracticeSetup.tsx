"use client";
/**
 * The practice screen (/practicar): the lessons, and a button for each of the two modes. "Modo
 * clase" gives every kind of exercise of those lessons and "Modo infinito" turns flashcards, of
 * words, sentences or both. The choices are kept with the account's settings.
 */
import { useState } from "react";
import { useReady } from "@/lib/account/client";
import { LESSONS, wordsOfLessons } from "@/lib/data/vocab";
import { CONTENT_LABELS, CONTENTS, sessionHref, type PracticeSettings } from "@/lib/exercises/config";
import { updateSettings, useSettings } from "@/lib/settings/store";
import { SilentModeCheckbox } from "@/components/settings/SilentMode";
import { ButtonLink, Card, Chips, Skeleton } from "@/components/ui/UI";

/** Adds `value` to the list, or takes it out (keeping the canonical order of `all`). */
const toggled = <T extends string>(list: readonly T[], value: T, all: readonly T[]): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : all.filter((v) => v === value || list.includes(v));

const ALL = "todas";
const LESSON_IDS = LESSONS.map((l) => l.id);

export function PracticeSetup({ urlLessons }: { urlLessons: string[] | null }) {
  const ready = useReady();
  const saved = useSettings((s) => s.practice);
  // A lesson's page links here with its lesson: it counts until something is changed.
  const [edited, setEdited] = useState(false);
  const { lessons, contents }: PracticeSettings =
    urlLessons && !edited ? { ...saved, lessons: urlLessons } : saved;
  const change = (patch: Partial<PracticeSettings>) => {
    setEdited(true);
    updateSettings({ practice: { lessons, contents, ...patch } });
  };

  // Until the account (or guest mode) is loaded its settings could still replace these choices.
  if (!ready)
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-40 rounded-3xl" />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-extrabold">Lecciones</h2>
          <span className="text-sm text-muted">{wordsOfLessons(lessons).length} palabras</span>
        </div>
        <Chips
          label="Lecciones"
          options={[
            { value: ALL, label: "Todas" },
            ...LESSONS.map((l) => ({ value: l.id, label: l.number, name: `Lección ${l.number}` })),
          ]}
          selected={lessons.length ? lessons : [ALL]}
          onToggle={(id) => change({ lessons: id === ALL ? [] : toggled(lessons, id, LESSON_IDS) })}
        />
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <ButtonLink href={sessionHref("clase", { lessons })} size="lg" full>
            Modo clase
          </ButtonLink>
          <p className="text-center text-sm text-muted">Ejercicios variados de tus clases.</p>
        </Card>
        <Card className="flex flex-col gap-3">
          <ButtonLink href={sessionHref("infinito", { lessons, contents })} variant="sky" size="lg" full>
            Modo infinito
          </ButtonLink>
          <p className="text-center text-sm text-muted">Tarjetas: del español al hanzi y el pinyin.</p>
          <Chips
            label="Tarjetas de"
            className="justify-center"
            options={CONTENTS.map((c) => ({ value: c, label: CONTENT_LABELS[c] }))}
            selected={contents}
            onToggle={(c) => {
              const next = toggled(contents, c, CONTENTS);
              if (next.length) change({ contents: next }); // there is always one chosen
            }}
          />
        </Card>
      </div>

      <SilentModeCheckbox />
    </div>
  );
}
