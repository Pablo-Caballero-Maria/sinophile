import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { PageProps } from "@/app";
import { ROWS_CLASS, wordRowHtml } from "@/components/hanzi/rows";
import { Icon } from "@/components/ui/icons";
import { Badge, EmptyState, PageHeader, SectionTitle, Skeleton } from "@/components/ui/UI";
import { useDictionarySearch } from "@/lib/data/dictionary";
import { LESSONS, VOCAB, vocabByHanzi } from "@/lib/data/vocab";
import { indexVocab, search, type VocabIndex } from "@/lib/dictionary";
import { dictionaryHref, wordHref, wordRowId } from "@/lib/links";
import type { DictEntry } from "@/lib/types";

let vocabIndex: VocabIndex | undefined;

/** A word found by the search `q` (none in the list of all your words): its page comes back to this row. */
const rowHtml = ({ hanzi, pinyin, meaning, id }: DictEntry, q?: string) =>
  wordRowHtml(
    {
      hanzi,
      pinyin,
      meaning,
      href: wordHref(hanzi, id, dictionaryHref({ q, id })),
      id: id && wordRowId(id),
    },
    2,
  );

const Results = ({ entries, q }: { entries: DictEntry[]; q: string }) => (
  <ul
    className={ROWS_CLASS}
    dangerouslySetInnerHTML={{ __html: entries.map((entry) => rowHtml(entry, q)).join("") }}
  />
);

let allWords: HTMLElement | undefined;

/**
 * Every word by lessons. It's always the same, so its elements are made only once, before they're
 * needed. The lessons out of sight aren't laid out until they come near, nor are the rows of the others.
 */
export function prepareAllWords(): HTMLElement {
  if (!allWords) {
    allWords = document.createElement("div");
    allWords.innerHTML = LESSONS.map(
      ({ number, words }) =>
        `<div class="pb-4 [content-visibility:auto]" style="contain-intrinsic-size:auto ${words.length * 74 + 20}px"><p class="mb-2 text-sm font-bold text-muted">Lección ${number}</p><ul class="${ROWS_CLASS}">${words
          .map(({ id, hanzi, pinyin, es }) => rowHtml({ hanzi, pinyin, meaning: es, source: "vocab", id }))
          .join("")}</ul></div>`,
    ).join("");
  }
  return allWords;
}

function AllWords() {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const words = prepareAllWords();
    // If they're already in another page (one is got ready while another is seen), these are a copy.
    box.current!.append(words.isConnected ? words.cloneNode(true) : words);
  }, []);
  return <div ref={box} />;
}

function DictionarySearch({ initial }: { initial: string }) {
  const [query, setQuery] = useState(initial);
  const q = query.trim();
  // Your vocabulary is searched here; CC-CEDICT by a worker.
  const mine = useMemo(() => (q ? search((vocabIndex ??= indexVocab(VOCAB)), q, 30) : []), [q]);
  const { entries, error } = useDictionarySearch(q);
  const general = useMemo(() => entries?.filter((e) => !vocabByHanzi(e.hanzi)), [entries]);

  return (
    <>
      <label className="flex items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 focus-within:border-sky">
        <Icon name="search" size={20} className="text-muted" />
        <input
          value={query}
          onInput={(e) => setQuery(e.currentTarget.value)}
          placeholder="Hanzi, pinyin (ni3hao3), español o inglés…"
          className="h-14 w-full bg-transparent text-lg outline-none"
          autoCapitalize="off"
          autoCorrect="off"
          spellcheck={false}
          type="search"
        />
      </label>

      {!q ? (
        <>
          <SectionTitle>Tu vocabulario</SectionTitle>
          <AllWords />
        </>
      ) : (
        <>
          <SectionTitle action={<Badge>{mine.length}</Badge>}>En tu vocabulario</SectionTitle>
          {mine.length ? (
            <Results entries={mine} q={q} />
          ) : (
            <p className="text-sm text-muted">Ninguna de tus palabras coincide.</p>
          )}
          <SectionTitle action={<Badge>CC-CEDICT · inglés</Badge>}>Diccionario general</SectionTitle>
          {error ? (
            <p className="text-sm text-bad">{error}</p>
          ) : !general ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 rounded-2xl" />
              ))}
            </div>
          ) : general.length ? (
            <Results entries={general} q={q} />
          ) : (
            <p className="text-sm text-muted">Sin resultados.</p>
          )}
        </>
      )}
    </>
  );
}

export default function DictionaryPage({ params }: PageProps) {
  const query = params.get("q") ?? "";
  if (VOCAB.length === 0 && !query) return <EmptyState icon="📖" title="Diccionario vacío" />;
  return (
    <>
      <PageHeader title="Diccionario" subtitle="Busca en tu vocabulario y en más de 100.000 palabras." />
      <DictionarySearch initial={query} />
    </>
  );
}
