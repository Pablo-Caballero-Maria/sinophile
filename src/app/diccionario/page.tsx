"use client";
import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useMemo, useState } from "react";
import { Hanzi, Pinyin, SpeakButton } from "@/components/hanzi/Hanzi";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/UI";
import { LESSONS, VOCAB } from "@/lib/data/vocab";
import { indexVocab, search } from "@/lib/dictionary";
import { dictionaryHref, wordHref, wordRowId } from "@/lib/links";
import type { DictEntry } from "@/lib/types";
import { useDictionarySearch } from "@/hooks/useDictionary";

const vocabIndex = indexVocab(VOCAB);
const vocabHanzi = new Set(VOCAB.map((w) => w.hanzi));

/** A word found by the search `q` (none in the list of all your words): its page comes back to this row. */
function ResultRow({ entry, q }: { entry: DictEntry; q?: string }) {
  const back = dictionaryHref({ q, id: entry.id });
  return (
    <li
      id={entry.id && wordRowId(entry.id)}
      className="flex scroll-mt-32 items-center gap-3 rounded-2xl border border-line bg-surface p-3"
    >
      <SpeakButton text={entry.hanzi} size="sm" slow={false} />
      <Link href={wordHref(entry.hanzi, entry.id, back)} className="flex min-w-0 flex-1 items-center gap-3">
        <Hanzi text={entry.hanzi} pinyin={entry.pinyin} className="shrink-0 text-2xl" />
        <span className="min-w-0 flex-1">
          <Pinyin text={entry.pinyin} className="block text-sm font-semibold" />
          <span className="line-clamp-2 text-sm text-muted">{entry.meaning}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-16 rounded-2xl" />
      ))}
    </div>
  );
}

function DictionarySearch({ initial }: { initial: string }) {
  const [query, setQuery] = useState(initial);
  const q = useDeferredValue(query.trim());
  // Your vocabulary is searched here, instantly; CC-CEDICT by the data worker (src/worker/).
  const mine = useMemo(() => search(vocabIndex, q, 30), [q]);
  const cedict = useDictionarySearch(q);
  const general = useMemo(() => (cedict.data ?? []).filter((e) => !vocabHanzi.has(e.hanzi)), [cedict.data]);

  return (
    <>
      <label className="flex items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 focus-within:border-sky">
        <Search size={20} className="text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Hanzi, pinyin (ni3hao3), español o inglés…"
          className="h-14 w-full bg-transparent text-lg outline-none"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          type="search"
        />
      </label>

      {!q ? (
        <>
          <SectionTitle>Tu vocabulario</SectionTitle>
          {LESSONS.map((lesson) => (
            <div key={lesson.id} className="mb-4">
              <p className="mb-2 text-sm font-bold text-muted">Lección {lesson.number}</p>
              <ul className="flex flex-col gap-2">
                {lesson.words.map((w) => (
                  <ResultRow
                    key={w.id}
                    entry={{ hanzi: w.hanzi, pinyin: w.pinyin, meaning: w.es, source: "vocab", id: w.id }}
                  />
                ))}
              </ul>
            </div>
          ))}
        </>
      ) : (
        <>
          <SectionTitle action={<Badge>{mine.length}</Badge>}>En tu vocabulario</SectionTitle>
          {mine.length ? (
            <ul className="flex flex-col gap-2">
              {mine.map((e) => (
                <ResultRow key={e.id} entry={e} q={q} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Ninguna de tus palabras coincide.</p>
          )}
          <SectionTitle action={<Badge>CC-CEDICT · inglés</Badge>}>Diccionario general</SectionTitle>
          {cedict.error ? (
            <p className="text-sm text-bad">{cedict.error}</p>
          ) : !cedict.data ? (
            <SkeletonRows />
          ) : general.length ? (
            <ul className="flex flex-col gap-2">
              {general.map((e, i) => (
                <ResultRow key={`${e.hanzi}-${i}`} entry={e} q={q} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Sin resultados.</p>
          )}
        </>
      )}
    </>
  );
}

function DictionaryView() {
  const query = useSearchParams().get("q") ?? "";
  if (VOCAB.length === 0 && !query) return <EmptyState icon="📖" title="Diccionario vacío" />;
  return (
    <div className="animate-fade-in">
      <PageHeader title="Diccionario" subtitle="Busca en tu vocabulario y en más de 100.000 palabras." />
      <DictionarySearch initial={query} />
    </div>
  );
}

export default function DictionaryPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
      <DictionaryView />
    </Suspense>
  );
}
