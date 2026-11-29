"use client";
/** /progreso — statistics of what has been practised: answers, accuracy, time, activity, skills, lessons. */
import { BookCheck, CalendarDays, CircleCheck, Clock, Target } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Card, cn, PageHeader, ProgressBar, SectionTitle, Skeleton } from "@/components/ui/UI";
import { LESSONS, VOCAB } from "@/lib/data/vocab";
import {
  isPractised,
  lessonTally,
  ratio,
  skillTally,
  totals,
  type Progress,
  type Tally,
} from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import { useReady } from "@/lib/account/client";
import { addDays, dayKey, formatDay } from "@/lib/text";
import { SKILLS } from "@/lib/types";

const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const weekday = (key: string) => WEEKDAYS[new Date(`${key}T12:00:00`).getDay()];

function StatTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-3">
      <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted uppercase">
        {icon}
        {label}
      </div>
      <p className="mt-1 text-2xl font-black tabular-nums">{value}</p>
    </div>
  );
}

/** "85 %" of a tally ("—" without answers). */
const percent = (t: Tally) => {
  const r = ratio(t);
  return r === null ? "—" : `${Math.round(r * 100)} %`;
};

/** Column chart of the answers of the last 7 days. */
function WeekChart({ progress }: { progress: Progress }) {
  const today = dayKey();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const values = days.map((d) => progress.days[d]?.answered ?? 0);
  const max = Math.max(...values, 1);
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? 6;
  const H = 140;
  return (
    <Card>
      <p className="mb-3 text-sm text-muted" aria-live="polite">
        <b className="text-fg">
          {weekday(days[shown])} {formatDay(days[shown], false)}
        </b>
        : {values[shown]} {values[shown] === 1 ? "respuesta" : "respuestas"}
      </p>
      <div className="relative" style={{ height: H }}>
        <div className="absolute inset-0 flex items-end justify-around border-b border-line">
          {values.map((v, i) => (
            <button
              key={days[i]}
              type="button"
              className="flex h-full w-full items-end justify-center"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onClick={() => setHover(i)}
              aria-label={`${weekday(days[i])}: ${v} respuestas`}
            >
              <span
                className={cn(
                  "w-full max-w-6 rounded-t transition-[height] duration-500",
                  i === shown ? "bg-sky" : "bg-sky/60",
                )}
                style={{ height: Math.max(v ? 3 : 0, (v / max) * H) }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex justify-around text-xs text-muted">
        {days.map((d) => (
          <span key={d} className={cn("w-full text-center", d === today && "font-bold text-fg")}>
            {weekday(d)}
          </span>
        ))}
      </div>
    </Card>
  );
}

/** GitHub-style activity heatmap (one hue, more practice = darker). */
function Heatmap({ progress }: { progress: Progress }) {
  const WEEKS = 20;
  const today = dayKey();
  const todayDow = (new Date().getDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -(WEEKS - 1) * 7 - todayDow);
  const level = (answers: number) =>
    answers <= 0 ? 0 : answers < 10 ? 1 : answers < 30 ? 2 : answers < 60 ? 3 : 4;
  const FILL = ["bg-surface-2", "bg-ok/30", "bg-ok/55", "bg-ok/80", "bg-ok"];
  const [hover, setHover] = useState<string | null>(null);
  return (
    <Card>
      <p className="mb-3 text-sm text-muted" aria-live="polite">
        {hover ? (
          <>
            <b className="text-fg">{formatDay(hover)}</b>: {progress.days[hover]?.answered ?? 0} respuestas ·{" "}
            {Math.round((progress.days[hover]?.ms ?? 0) / 60_000)} min
          </>
        ) : (
          "Toca un día para ver el detalle."
        )}
      </p>
      <div
        className="grid max-w-[36rem] gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: WEEKS }, (_, w) => (
          <div key={w} className="flex flex-col gap-[3px]">
            {Array.from({ length: 7 }, (_, d) => {
              const key = addDays(start, w * 7 + d);
              if (key > today) return <span key={d} className="aspect-square w-full" />;
              const answers = progress.days[key]?.answered ?? 0;
              return (
                <button
                  key={d}
                  type="button"
                  title={`${formatDay(key)}: ${answers} respuestas`}
                  onMouseEnter={() => setHover(key)}
                  onClick={() => setHover(key)}
                  className={cn(
                    "aspect-square w-full rounded-[3px]",
                    FILL[level(answers)],
                    key === today && "ring-2 ring-sky ring-offset-1 ring-offset-surface",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-xs text-muted">
        Menos{" "}
        {FILL.map((f) => (
          <span key={f} className={cn("h-3 w-3 rounded-[3px]", f)} />
        ))}{" "}
        Más
      </div>
    </Card>
  );
}

export default function ProgressPage() {
  const ready = useReady();
  const progress = useProgress();
  if (!ready)
    return (
      <div>
        <PageHeader title="Tu progreso" />
        <Skeleton className="h-32 rounded-3xl" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-48 rounded-3xl" />
      </div>
    );

  const all = totals(progress);
  const minutes = Math.round(all.ms / 60_000);
  const practised = VOCAB.filter((w) => isPractised(progress, w.id)).length;

  return (
    <div className="animate-fade-in">
      <PageHeader title="Tu progreso" subtitle="Lo que has practicado, sin puntos ni rachas." />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatTile icon={<CircleCheck size={14} />} label="Respuestas" value={`${all.answered}`} />
        <StatTile icon={<Target size={14} />} label="Aciertos" value={percent(all)} />
        <StatTile
          icon={<Clock size={14} />}
          label="Tiempo"
          value={minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`}
        />
        <StatTile icon={<CalendarDays size={14} />} label="Días" value={`${all.days}`} />
        <StatTile icon={<BookCheck size={14} />} label="Palabras" value={`${practised}/${VOCAB.length}`} />
      </div>

      <SectionTitle>Últimos 7 días</SectionTitle>
      <WeekChart progress={progress} />

      <SectionTitle>Actividad</SectionTitle>
      <Heatmap progress={progress} />

      <SectionTitle>Destrezas</SectionTitle>
      <Card className="flex flex-col gap-3">
        {SKILLS.map((skill) => {
          const tally = skillTally(progress, VOCAB, skill.id);
          return (
            <div key={skill.id} className="flex items-center gap-3">
              <span
                lang="zh-CN"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-2 font-hanzi text-lg"
              >
                {skill.icon}
              </span>
              <span className="w-32 shrink-0 text-sm font-semibold">{skill.label}</span>
              <ProgressBar value={ratio(tally) ?? 0} className="flex-1" />
              <span className="w-20 text-right text-sm text-muted tabular-nums">
                {tally.correct}/{tally.answered}
              </span>
            </div>
          );
        })}
        <p className="text-xs text-muted">Aciertos de todas tus respuestas en cada destreza.</p>
      </Card>

      <SectionTitle>Lecciones</SectionTitle>
      <div className="flex flex-col gap-2">
        {LESSONS.map((lesson) => {
          const tally = lessonTally(progress, lesson);
          return (
            <Link
              key={lesson.id}
              href={`/leccion?id=${lesson.id}`}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 hover:bg-surface-2"
            >
              <span className="w-24 shrink-0 font-bold">Lección {lesson.number}</span>
              <ProgressBar
                value={tally.practised / Math.max(1, lesson.words.length)}
                className="flex-1"
                barClassName="bg-sky"
              />
              <span className="w-40 text-right text-xs text-muted">
                {tally.practised}/{lesson.words.length} practicadas · {percent(tally)}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
