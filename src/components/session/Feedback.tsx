/** Bottom sheet shown after each answer (green/red), Duolingo-style. */
import { Icon } from "@/components/ui/icons";
import { useState } from "preact/hooks";
import type { AnswerResult } from "@/lib/exercises/types";
import { pick } from "@/lib/random";
import { hasHan } from "@/lib/text";
import { Hanzi } from "@/components/hanzi/Hanzi";
import { useEnter } from "@/components/ui/keys";
import { Button, cn } from "@/components/ui/UI";

const PRAISE = [
  "¡Correcto!",
  "¡Muy bien!",
  "¡Genial!",
  "¡Perfecto!",
  "¡Excelente!",
  "¡Así se hace!",
  "¡太好了!",
];

export function FeedbackBar({ result, onContinue }: { result: AnswerResult; onContinue: () => void }) {
  const [praise] = useState(() => pick(PRAISE));
  useEnter(onContinue);

  const ok = result.correct;
  return (
    <div
      data-bar
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t-2 pb-safe",
        ok ? "border-ok/30 bg-ok-soft" : "border-bad/30 bg-bad-soft",
      )}
      role="status"
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 pt-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 gap-3">
          <span
            className={cn(
              "grid h-12 w-12 shrink-0 place-items-center rounded-full text-white",
              ok ? "bg-ok" : "bg-bad",
            )}
          >
            {ok ? (
              <Icon name="check" size={28} strokeWidth={3} />
            ) : (
              <Icon name="x" size={28} strokeWidth={3} />
            )}
          </span>
          <div className={cn("min-w-0", ok ? "text-ok" : "text-bad")}>
            <p className="text-xl font-black">
              {ok ? praise : result.solution ? "Respuesta correcta:" : "¡Casi!"}
            </p>
            {!ok &&
              result.solution &&
              (hasHan(result.solution) ? (
                <Hanzi text={result.solution} className="text-2xl" />
              ) : (
                <p className="text-lg font-semibold">{result.solution}</p>
              ))}
            {!ok && result.given && (
              <p className="truncate text-sm opacity-80">Tu respuesta: {result.given}</p>
            )}
            {result.note && <p className="text-sm font-medium opacity-90">{result.note}</p>}
          </div>
        </div>
        <Button variant={ok ? "ok" : "bad"} size="lg" className="sm:w-48" data-press onClick={onContinue}>
          Continuar
        </Button>
      </div>
    </div>
  );
}
