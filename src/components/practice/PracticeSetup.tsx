"use client";
/**
 * The practice screen (/practicar): what the one practice mode includes before it starts. The
 * lessons (or a word, from its page), whether to practise words and/or sentences, and which
 * combinations of exercise: what the question shows (hanzi, pinyin, meaning, sound), what the
 * answer asks for and how it is given; every kind of exercise those let in is listed, to leave any
 * out on its own. The choices are kept with the account's settings.
 */
import { RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useReady } from "@/lib/account/client";
import { useExercises, usePhrases } from "@/lib/data/remote";
import { LESSONS, VOCAB } from "@/lib/data/vocab";
import {
  ANSWER_LABELS,
  CONTENT_LABELS,
  CONTENTS,
  DEFAULT_PRACTICE,
  FACES,
  METHOD_LABELS,
  METHODS,
  PROMPT_LABELS,
  practiceQuery,
  type Content,
  type Face,
  type PracticeConfig,
  type PracticeSettings,
} from "@/lib/exercises/config";
import { planPractice, selectWords, type KindRow } from "@/lib/exercises/plan";
import { allSentences, buildPool, type GenContext } from "@/lib/exercises/pool";
import { secureRandom } from "@/lib/random";
import { updateSettings, useSettings } from "@/lib/settings/store";
import { speechInputSupported } from "@/lib/speech";
import { Hanzi } from "@/components/hanzi/Hanzi";
import { SilentModeCheckbox } from "@/components/settings/SilentMode";
import { Button, ButtonLink, Card, Checkbox, Chips, cn, Skeleton } from "@/components/ui/UI";

/** Adds `value` to the list, or takes it out (keeping the canonical order of `all`). */
const toggled = <T extends string>(list: readonly T[], value: T, all: readonly T[]): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : all.filter((v) => v === value || list.includes(v));

function StartButton({ href, disabled, children }: { href: string; disabled: boolean; children: ReactNode }) {
  return disabled ? (
    <Button size="lg" full disabled>
      {children}
    </Button>
  ) : (
    <ButtonLink href={href} size="lg" full>
      {children}
    </ButtonLink>
  );
}

function Group({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-extrabold">{title}</h2>
      {hint && <p className="-mt-1 text-sm text-muted">{hint}</p>}
      {children}
    </section>
  );
}

const PROMPT_HEADINGS: Record<Face, string> = {
  hanzi: "ves el hanzi",
  pinyin: "ves el pinyin",
  meaning: "ves el significado",
  sound: "oyes el sonido",
};

/** The kinds of exercise the choices let in, grouped by content and by what they show. */
function KindList({ rows, onToggle }: { rows: KindRow[]; onToggle: (id: string) => void }) {
  const groups = CONTENTS.flatMap((content) =>
    FACES.map((face) => ({
      title: `${CONTENT_LABELS[content]} · ${PROMPT_HEADINGS[face]}`,
      rows: rows.filter((r) => r.kind.content === content && r.kind.prompt === face),
    })),
  ).filter((g) => g.rows.length);
  if (groups.length === 0)
    return <p className="text-sm text-muted">Ninguna combinación: marca algo más en cada apartado.</p>;
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.title}>
          <h3 className="mb-1 text-sm font-bold text-muted">{group.title}</h3>
          {group.rows.map(({ kind, included, reason }) => (
            <Checkbox
              key={kind.id}
              checked={included}
              onChange={() => onToggle(kind.id)}
              label={kind.label}
              description={reason ? `No saldrá: ${reason}.` : undefined}
              className={cn(reason && "opacity-60")}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function PracticeSetup({ urlLessons, words }: { urlLessons: string[] | null; words: string[] }) {
  const ready = useReady();
  const saved = useSettings((s) => s.practice);
  const silent = useSettings((s) => s.silentMode);
  const showPinyin = useSettings((s) => s.showPinyin);
  // A lesson's page links here with its lesson: it counts until something is changed.
  const [edited, setEdited] = useState(false);
  const choices: PracticeSettings = urlLessons && !edited ? { ...saved, lessons: urlLessons } : saved;
  const config: PracticeConfig = { ...choices, words };
  const change = (patch: Partial<PracticeSettings>) => {
    setEdited(true);
    updateSettings({ practice: { ...choices, ...patch } });
  };

  const exercises = useExercises();
  const phrases = usePhrases(choices.contents.includes("sentences"));
  const sets = exercises.data?.file.words;
  const sentences = useMemo(
    () => (sets ? allSentences(sets, phrases.data?.phrases ?? [], VOCAB) : null),
    [sets, phrases.data],
  );
  const [speechInput] = useState(speechInputSupported);
  const query = practiceQuery(config);
  // Trying every kind on the pool takes a few milliseconds: only again when something changes.
  const { selectedWords, pool, plan } = useMemo(() => {
    const selectedWords = selectWords(config);
    const pool = sentences && sets ? buildPool(selectedWords, sentences, sets, config) : null;
    const ctx: GenContext = {
      vocab: VOCAB,
      sentences: sentences ?? [],
      showPinyin,
      random: secureRandom,
      recent: new Set(),
    };
    return { selectedWords, pool, plan: planPractice(config, { silent, speechInput }, pool, ctx) };
    // `config` is new on every render; `query` says everything it holds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, sentences, sets, showPinyin, silent, speechInput]);
  const loading = exercises.loading || phrases.loading;
  const canStart = plan.active > 0 && selectedWords.length > 0;
  const start = (
    <StartButton href={`/sesion?${query}`} disabled={!canStart}>
      {canStart ? "Empezar" : selectedWords.length ? "Elige algún tipo de ejercicio" : "No hay palabras"}
    </StartButton>
  );

  const wordList = words.map((id) => VOCAB.find((w) => w.id === id)).filter((w) => !!w);

  // Until the account (or guest mode) is loaded its settings could still replace these choices.
  if (!ready)
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3">
        <p className="font-semibold">
          {plan.active} {plan.active === 1 ? "tipo de ejercicio" : "tipos de ejercicio"} con{" "}
          {selectedWords.length} {selectedWords.length === 1 ? "palabra" : "palabras"}
          {pool && choices.contents.includes("sentences") ? ` y ${pool.sentences.length} frases` : ""}, al
          azar y sin fin.
        </p>
        {start}
      </Card>

      <Card className="flex flex-col gap-5">
        {wordList.length ? (
          <Group title="Palabras">
            <div className="flex flex-wrap items-center gap-2">
              {wordList.map((w) => (
                <span key={w.id} className="rounded-2xl border border-line px-3 py-1">
                  <Hanzi text={w.hanzi} pinyin={w.pinyin} className="text-xl" /> {w.es}
                </span>
              ))}
              <Link
                href={`/practicar${choices.lessons.length ? `?l=${choices.lessons.join(",")}` : ""}`}
                className="flex items-center gap-1 text-sm font-semibold text-sky"
              >
                <X size={16} /> Practicar lecciones
              </Link>
            </div>
          </Group>
        ) : (
          <Group title="Lecciones" hint={`${selectedWords.length} palabras`}>
            <Chips
              label="Lecciones que practicar"
              options={[
                { value: "todas", label: "Todas" },
                ...LESSONS.map((l) => ({ value: l.id, label: `Lección ${l.number}` })),
              ]}
              selected={choices.lessons.length ? choices.lessons : ["todas"]}
              onToggle={(id) =>
                change({
                  lessons:
                    id === "todas"
                      ? []
                      : toggled(
                          choices.lessons,
                          id,
                          LESSONS.map((l) => l.id),
                        ),
                })
              }
            />
          </Group>
        )}

        <Group title="Qué practicar">
          <Chips<Content>
            label="Qué practicar"
            options={CONTENTS.map((c) => ({
              value: c,
              label:
                c === "words"
                  ? `${CONTENT_LABELS.words} (${selectedWords.length})`
                  : `${CONTENT_LABELS.sentences}${pool ? ` (${pool.sentences.length})` : ""}`,
            }))}
            selected={choices.contents}
            onToggle={(c) => change({ contents: toggled(choices.contents, c, CONTENTS) })}
          />
          <p className="text-sm text-muted">
            Las frases son las de ejemplo y los ejercicios de tus clases y frases reales que solo usan tus
            palabras.
          </p>
        </Group>

        <Group title="Lo que ves u oyes" hint="En la pregunta.">
          <Chips<Face>
            label="Lo que ves u oyes"
            options={FACES.map((f) => ({ value: f, label: PROMPT_LABELS[f] }))}
            selected={choices.prompts}
            onToggle={(f) => change({ prompts: toggled(choices.prompts, f, FACES) })}
          />
        </Group>

        <Group title="Lo que respondes">
          <Chips<Face>
            label="Lo que respondes"
            options={FACES.map((f) => ({ value: f, label: ANSWER_LABELS[f] }))}
            selected={choices.answers}
            onToggle={(f) => change({ answers: toggled(choices.answers, f, FACES) })}
          />
        </Group>

        <Group title="Cómo respondes" hint="La pronunciación se responde siempre hablando.">
          <Chips
            label="Cómo respondes"
            options={METHODS.map((m) => ({ value: m, label: METHOD_LABELS[m] }))}
            selected={choices.methods}
            onToggle={(m) => change({ methods: toggled(choices.methods, m, METHODS) })}
          />
        </Group>

        <SilentModeCheckbox />
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <h2 className="flex-1 font-extrabold">
            {plan.active} {plan.active === 1 ? "tipo de ejercicio" : "tipos de ejercicio"}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => change({ ...structuredClone(DEFAULT_PRACTICE), lessons: choices.lessons })}
          >
            <RotateCcw size={16} /> Restablecer
          </Button>
        </div>
        <p className="text-sm text-muted">
          Salen al azar, todos con la misma probabilidad, sin fin: terminas cuando quieras. Desmarca los que
          no quieras.
        </p>
        {loading ? (
          <Skeleton className="h-64 rounded-2xl" />
        ) : (
          <KindList
            rows={plan.rows}
            onToggle={(id) =>
              change({
                excluded: choices.excluded.includes(id)
                  ? choices.excluded.filter((x) => x !== id)
                  : [...choices.excluded, id],
              })
            }
          />
        )}
      </Card>

      {start}
    </div>
  );
}
