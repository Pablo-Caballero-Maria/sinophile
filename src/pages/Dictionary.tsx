import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import type { PageProps } from "@/app";
import { ROWS_CLASS, wordRowHtml } from "@/components/hanzi/rows";
import { Icon } from "@/components/ui/icons";
import { Badge, EmptyState, PageHeader, SectionTitle } from "@/components/ui/UI";
import { LESSONS, VOCAB } from "@/lib/data/vocab";
import { indexVocab, search, type VocabIndex } from "@/lib/dictionary";
import { dictionaryHref, wordHref, wordRowId } from "@/lib/links";
import type { VocabEntry } from "@/lib/types";
import { readdress } from "@/router";

let vocabIndex: VocabIndex | undefined;

/** A word found by the search `q` (none in the list of all your words): its page comes back to this row. */
const rowHtml = ({ hanzi, pinyin, es, id }: VocabEntry, q?: string) =>
  wordRowHtml(
    {
      hanzi,
      pinyin,
      meaning: es,
      href: wordHref(hanzi, id, dictionaryHref({ q, id })),
      id: wordRowId(id),
    },
    2,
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
          .map((word) => rowHtml(word))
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
  const found = useMemo(() => (q ? search((vocabIndex ??= indexVocab(VOCAB)), q, 30) : []), [q]);

  return (
    <>
      <label className="flex items-center gap-2 rounded-2xl border-2 border-line bg-surface px-4 focus-within:border-sky">
        <Icon name="search" size={20} className="text-muted" />
        <input
          value={query}
          onInput={({ currentTarget: { value } }) => {
            setQuery(value);
            readdress(dictionaryHref({ q: value.trim() }));
          }}
          aria-label="Buscar"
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
          <SectionTitle action={<Badge>{found.length}</Badge>}>En tu vocabulario</SectionTitle>
          {found.length ? (
            <ul
              className={ROWS_CLASS}
              dangerouslySetInnerHTML={{ __html: found.map((word) => rowHtml(word, q)).join("") }}
            />
          ) : (
            <p className="text-sm text-muted">Ninguna de tus palabras coincide.</p>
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
      <PageHeader title="Diccionario" />
      <DictionarySearch initial={query} />
    </>
  );
}
