"use client";
/** End-of-session screen: answers, accuracy and time, and the mistakes to go over. */
import { CircleCheck, Clock, PenLine, Target, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAccount } from "@/lib/account/client";
import { accuracy, mistakes, type SessionState } from "@/lib/exercises/session";
import type { Exercise } from "@/lib/exercises/types";
import { hasHan } from "@/lib/text";
import { Hanzi } from "@/components/hanzi/Hanzi";
import { Button, ButtonLink, cn } from "@/components/ui/UI";

/** Short text describing what an exercise asked (for the list of mistakes). */
export function promptLabel(ex: Exercise): string {
  switch (ex.type) {
    case "choice":
    case "tiles":
    case "typing": {
      const p = ex.prompt;
      if (p.kind === "word") return p.word.hanzi;
      if (p.kind === "text" || p.kind === "pinyin") return p.text;
      if (p.kind === "audio") return "zh" in p.reveal ? p.reveal.zh.join("") : p.reveal.hanzi;
      return p.sentence.zh.join("");
    }
    case "write":
    case "flashcard":
      return ex.word.hanzi;
    case "phrasecard":
      return ex.phrase.zh.join("");
    case "speak":
      return ex.hanzi;
    case "match":
      return ex.pairs.map((p) => p.left.text).join(" · ");
  }
}

function Tile({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-2xl border-2 p-3", color)}>
      <span className="text-xs font-bold tracking-wide uppercase">{label}</span>
      <span className="mt-1 flex items-center gap-1 text-2xl font-black">
        {icon}
        {value}
      </span>
    </div>
  );
}

export function SessionSummary({
  state,
  exitHref,
  setupHref,
  onRestart,
}: {
  state: SessionState;
  exitHref: string;
  /** The practice screen with the session's choices. */
  setupHref: string;
  onRestart: () => void;
}) {
  const account = useAccount();
  const score = accuracy(state);
  const [minutes] = useState(() => Math.max(1, Math.round((Date.now() - state.startedAt) / 60_000)));
  const wrong = mistakes(state);

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl animate-fade-in flex-col px-4 pt-10 pb-32">
      <h1 className="text-center text-3xl font-black">Sesión terminada</h1>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile
          icon={<CircleCheck size={20} />}
          label="Respuestas"
          value={`${state.answered}`}
          color="border-sky text-sky"
        />
        <Tile
          icon={<Target size={20} />}
          label="Aciertos"
          value={score === null ? "—" : `${score}%`}
          color="border-ok text-ok"
        />
        <Tile
          icon={<Clock size={20} />}
          label="Tiempo"
          value={`${minutes} min`}
          color="border-line text-fg"
        />
        <Tile
          icon={<PenLine size={20} />}
          label="Dibujos"
          value={`${state.practiced}`}
          color="border-line text-fg"
        />
      </div>

      {account.status !== "user" && (
        <Link
          href="/cuenta"
          className="mt-6 flex items-center gap-3 rounded-2xl border-2 border-sky/40 bg-sky-soft p-3 text-sm"
        >
          <UserRound size={22} className="shrink-0 text-sky" />
          <span>
            <b>Modo invitado:</b> lo practicado se perderá al cerrar la app. Entra o crea una cuenta para
            guardarlo.
          </span>
        </Link>
      )}

      {wrong.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 font-extrabold">Para repasar</h2>
          <ul className="flex flex-col gap-2">
            {wrong.map(({ exercise, result }, i) => (
              <li key={i} className="rounded-2xl border border-line bg-surface p-3 text-sm">
                <p className="text-muted">{exercise.instruction}</p>
                <p className="font-semibold">
                  {hasHan(promptLabel(exercise)) ? (
                    <Hanzi text={promptLabel(exercise)} className="text-lg" />
                  ) : (
                    promptLabel(exercise)
                  )}
                </p>
                {result.given && <p className="text-bad">✗ {result.given}</p>}
                {result.solution && <p className="text-ok">✓ {result.solution}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 pb-safe">
        <div className="mx-auto flex max-w-2xl flex-wrap gap-3 px-4 pt-3">
          <Button size="lg" className="flex-1" onClick={onRestart}>
            Seguir practicando
          </Button>
          <ButtonLink href={setupHref} variant="secondary" size="lg" className="flex-1">
            Cambiar ejercicios
          </ButtonLink>
          <ButtonLink href={exitHref} variant="ghost" size="lg" className="basis-full">
            Salir
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
