/**
 * Home-page card: how many words you know and how they compare with HSK 2 (HSK 3.0: its 500
 * words, the 300 of HSK 1 included).
 * A word counts once it has been practised, so each account (and each guest
 * visit) has its own count.
 */
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "@/components/ui/icons";
import { Card, cn, Ring } from "@/components/ui/UI";
import { useReady } from "@/lib/account/client";
import { VOCAB_POSITION } from "@/lib/data/vocab";
import { HSK_TOTAL, hskCount, percent } from "@/lib/hsk-count";
import { practisedWords } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import { HskList } from "./HskList";

/** A percentage ring next to a big number and its caption. */
function Stat({
  percent: pct,
  color,
  value,
  caption,
}: {
  percent: number;
  color: string;
  value: ComponentChildren;
  caption: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
      <Ring value={pct / 100} size={60} stroke={6} color={color}>
        <span className="text-sm font-extrabold tabular-nums">{pct}%</span>
      </Ring>
      <div className="min-w-0 leading-tight">
        <p className="text-2xl font-black tabular-nums">{value}</p>
        <p className="text-sm text-muted">{caption}</p>
      </div>
    </div>
  );
}

export function VocabSummary() {
  const ready = useReady();
  const progress = useProgress();
  const [opened, setOpened] = useState(false);

  const words = [...practisedWords(progress)].flatMap((id) => VOCAB_POSITION.get(id) ?? []);
  const total = words.length;
  const { own, known } = hskCount(words);
  return (
    <Card>
      {/* Until the account comes, everything is in its place but the numbers. */}
      <div className={cn("", !ready && "opacity-0")} aria-busy={!ready}>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Icon name="book-open" />
          </span>
          <div className="min-w-0">
            <p className="text-lg leading-tight font-extrabold">
              Conoces <span className="text-2xl text-brand tabular-nums">{ready ? total : ""}</span>{" "}
              {total === 1 ? "palabra" : "palabras"}
            </p>
            {total === 0 && (
              <p className="text-sm text-muted">
                Cuando practiques una lección, aquí irán apareciendo sus palabras.
              </p>
            )}
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Stat
            percent={percent(own, total)}
            color="var(--color-sky)"
            value={own}
            caption={"de ellas son del HSK\u00a02"}
          />
          <Stat
            percent={percent(known, HSK_TOTAL)}
            color="var(--color-ok)"
            value={
              <>
                {ready ? known : ""}
                <span className="text-base font-bold text-muted">/{HSK_TOTAL}</span>
              </>
            }
            caption={"palabras del HSK\u00a02 que conoces"}
          />
        </div>
      </div>
      <details className="group mt-2" onToggle={() => setOpened(true)}>
        <summary
          // Made while the finger or the mouse is still on its way.
          onPointerEnter={() => setOpened(true)}
          onPointerDown={() => setOpened(true)}
          onClick={() => setOpened(true)}
          className="flex cursor-pointer list-none items-center justify-between rounded-xl px-1 py-2 text-sm font-bold text-muted hover:text-fg [&::-webkit-details-marker]:hidden"
        >
          Ver las palabras del HSK 2
          <Icon name="chevron-down" size={18} className="group-open:rotate-180" />
        </summary>
        {opened && <HskList />}
      </details>
    </Card>
  );
}
