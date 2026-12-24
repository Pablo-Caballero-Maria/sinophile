/**
 * /palabra?id=<vocab id>  or  /palabra?h=<hanzi>  — word details, strokes, examples, answers per
 * skill. "Volver" goes to the dictionary when the word was opened there (`volver`, lib/links.ts),
 * or else to its lesson.
 */
import { useState } from "preact/hooks";
import type { PageProps } from "@/app";
import { Hanzi, Pinyin, SentenceView, SpeakButton, StrokeOrder } from "@/components/hanzi/Hanzi";
import { Icon } from "@/components/ui/icons";
import {
  Badge,
  Button,
  Card,
  cn,
  EmptyState,
  PageHeader,
  ProgressBar,
  SectionTitle,
  Skeleton,
} from "@/components/ui/UI";
import { useReady } from "@/lib/account/client";
import { useWordData } from "@/lib/data/content";
import { definitionsOf } from "@/lib/data/dictionary";
import { suggestId, vocabLine } from "@/lib/data/format";
import { LESSON_BY_ID, relatedWords, vocabByHanzi, wordById } from "@/lib/data/vocab";
import { dictionaryBack, wordHref } from "@/lib/links";
import { itemOf } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import { useResource } from "@/lib/resource";
import { strokesOf } from "@/lib/strokes";
import { hanChars } from "@/lib/text";
import { spanishOf } from "@/lib/translate";
import { SKILLS, type VocabEntry } from "@/lib/types";

/** `gloss`: the character's in CC-CEDICT, or null when it has to be looked up there. */
function CharacterCard({ char, gloss, back }: { char: string; gloss: string | null; back: string | null }) {
  const { value: data } = useResource(strokesOf(char));
  const { value: found } = useResource(gloss === null ? definitionsOf(char) : null);
  const definition = gloss ?? found?.[0]?.meaning;
  return (
    <div className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface p-3">
      <StrokeOrder char={char} />
      <a href={wordHref(char, vocabByHanzi(char)?.id, back)} className="text-center">
        <Hanzi text={char} className="text-xl" />
      </a>
      <span className="text-xs text-muted">{data ? `${data.strokes.length} trazos` : "…"}</span>
      {definition && (
        <span className="line-clamp-2 max-w-[11rem] text-center text-xs text-muted">{definition}</span>
      )}
    </div>
  );
}

/** The Spanish of a word that isn't in the course, asked for with a button. */
function Translation({ hanzi }: { hanzi: string }) {
  const spanish = spanishOf(hanzi);
  const [asked, setAsked] = useState(spanish.value !== undefined);
  const { value, error } = useResource(asked ? spanish : null);
  return value || error ? (
    <p className={cn("text-xl font-bold", error && "text-base text-bad")}>{value ?? error!.message}</p>
  ) : (
    <Button size="sm" variant="secondary" onClick={() => setAsked(true)} disabled={asked}>
      <Icon name="languages" size={16} /> Traducir al español
    </Button>
  );
}

function CopyButton({ hanzi, pinyin }: { hanzi: string; pinyin: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      full
      className="mt-4"
      onClick={() => {
        const line = vocabLine({ id: suggestId(pinyin), hanzi, pinyin, es: spanishOf(hanzi).value ?? "" });
        void navigator.clipboard.writeText(line + ",");
        setCopied(true);
      }}
    >
      <Icon name="copy" size={18} />{" "}
      {copied ? "¡Copiado! Pégalo en data/lección N/vocab.json" : "Copiar como entrada de vocab.json"}
    </Button>
  );
}

function Answers({ word }: { word: VocabEntry }) {
  const ready = useReady();
  const progress = useProgress();
  return (
    <>
      <SectionTitle>Tus respuestas</SectionTitle>
      <Card className="flex flex-col gap-3">
        {ready ? (
          SKILLS.map((skill) => {
            const item = itemOf(progress, word.id, skill.id);
            return (
              <div key={skill.id} className="flex items-center gap-3">
                <span lang="zh-CN" className="w-6 text-center font-hanzi text-lg text-muted">
                  {skill.icon}
                </span>
                <span className="w-32 text-sm font-semibold">{skill.label}</span>
                <ProgressBar value={item?.s ? item.c / item.s : 0} className="flex-1" barClassName="bg-ok" />
                <span className="w-24 text-right text-xs text-muted">
                  {item ? `${item.c}/${item.s} aciertos` : "sin practicar"}
                </span>
              </div>
            );
          })
        ) : (
          <Skeleton className="h-40" />
        )}
      </Card>
    </>
  );
}

export default function WordPage({ params }: PageProps) {
  const id = params.get("id");
  const word = id ? wordById(id) : vocabByHanzi(params.get("h") ?? "");
  const hanzi = word?.hanzi ?? params.get("h") ?? "";
  const data = useWordData(hanzi, word?.id);
  // The course's words come with their entries; the others are looked up in the whole dictionary.
  const lookup = useResource(word || !hanzi ? null : definitionsOf(hanzi));
  if (!hanzi) return <EmptyState icon="🔍" title="Palabra no encontrada" />;

  const definitions = word
    ? (data?.definitions ?? []).map(([pinyin, meaning]) => ({ pinyin, meaning }))
    : (lookup.value ?? []);
  const loading = !word && !lookup.value && !lookup.error;
  const pinyin = word?.pinyin ?? definitions[0]?.pinyin ?? "";
  const lesson = word && LESSON_BY_ID.get(word.lesson);
  const back = dictionaryBack(params.get("volver"));
  const related = relatedWords(hanzi);

  return (
    <>
      <PageHeader
        back={back ?? (lesson ? `/leccion?id=${lesson.id}` : "/diccionario")}
        title={<span className="sr-only">{hanzi}</span>}
      />
      <Card className="flex flex-col items-center gap-2 text-center">
        <Hanzi text={hanzi} pinyin={pinyin} className="text-7xl sm:text-8xl" />
        {pinyin ? (
          <Pinyin text={pinyin} className="text-2xl font-semibold" />
        ) : (
          loading && <Skeleton className="h-7 w-32" />
        )}
        {word ? (
          <p className="text-2xl font-bold">{word.es}</p>
        ) : definitions.length ? (
          <p className="text-lg">
            {definitions[0]!.meaning} <Badge>inglés</Badge>
          </p>
        ) : (
          loading && <Skeleton className="h-6 w-48" />
        )}
        {!word && <Translation hanzi={hanzi} />}
        <SpeakButton text={hanzi} className="mt-2" />
        {lesson && (
          <a href={`/leccion?id=${lesson.id}`}>
            <Badge className="bg-sky-soft text-sky">Lección {lesson.number}</Badge>
          </a>
        )}
      </Card>

      {!word && pinyin && <CopyButton hanzi={hanzi} pinyin={pinyin} />}

      {data?.note && <p className="mt-4 rounded-2xl bg-gold-soft p-4">💡 {data.note}</p>}

      <SectionTitle>Caracteres y orden de trazos</SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[...new Set(hanChars(hanzi))].map((char) => (
          <CharacterCard
            key={char}
            char={char}
            gloss={data ? (data.glosses[char] ?? null) : ""}
            back={back}
          />
        ))}
      </div>

      <SectionTitle>Frases de ejemplo</SectionTitle>
      {!data ? (
        <Skeleton className="h-24 rounded-3xl" />
      ) : data.examples.length ? (
        <div className="flex flex-col gap-3">
          {data.examples.map((sentence, i) => (
            <Card key={i}>
              <SentenceView sentence={sentence} highlight={hanzi} size="text-xl" />
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">Todavía no hay frases con esta palabra.</p>
      )}

      {word && <Answers word={word} />}

      {related.length > 0 && (
        <>
          <SectionTitle>Palabras relacionadas</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {related.map((w) => (
              <a
                key={w.id}
                href={wordHref(w.hanzi, w.id, back)}
                className="rounded-2xl border border-line bg-surface px-3 py-2 hover:bg-surface-2"
              >
                <Hanzi text={w.hanzi} pinyin={w.pinyin} className="text-xl" />{" "}
                <span className="text-sm text-muted">{w.es}</span>
              </a>
            ))}
          </div>
        </>
      )}

      {definitions.length > 0 && (
        <>
          <SectionTitle action={<Badge>CC-CEDICT</Badge>}>Diccionario general (inglés)</SectionTitle>
          <ul className="flex flex-col gap-2">
            {definitions.map((definition, i) => (
              <li key={i} className="rounded-2xl border border-line bg-surface p-3">
                <Pinyin text={definition.pinyin} className="font-semibold" />{" "}
                <span className="text-muted">— {definition.meaning}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
