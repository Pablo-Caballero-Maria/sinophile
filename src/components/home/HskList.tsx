/** The words of the HSK 2 list, those you know apart (home page, when it's opened). */
import { useMemo, useState } from "preact/hooks";
import { esc } from "@/components/hanzi/markup";
import { cn, Segmented } from "@/components/ui/UI";
import { wordById } from "@/lib/data/vocab";
import { HOMOGRAPHS, HSK, hskSummary, posLabel, type HskSummary, type HskWord } from "@/lib/hsk";
import { wordHref } from "@/lib/links";
import { practisedWords } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";

type Filter = "todas" | "conocidas" | "pendientes";

const filterLabel = (count: number, text: string) => (
  <span className="leading-tight">
    <span className="block font-extrabold tabular-nums">{count}</span>
    <span className="block text-xs">{text}</span>
  </span>
);

/** A word of the list, linked, as markup (there are 500). */
function wordHtml({ hanzi, pinyin, pos }: HskWord, { known }: HskSummary): string {
  const via = known.get(hanzi);
  const inside = via && via.hanzi !== hanzi ? via.hanzi : null;
  return (
    `<li><a href="${esc(wordHref(hanzi, inside ? undefined : via?.id))}"${inside ? ` title="La conoces por ${esc(inside)}"` : ""} class="block min-w-14 rounded-xl border px-2 py-1 text-center leading-tight ${via ? "border-ok/40 bg-ok-soft text-muted hover:border-ok" : "border-line bg-surface text-muted hover:bg-surface-2"}">` +
    `<span lang="zh-CN" class="block font-hanzi text-lg ${via ? "font-bold text-ok" : ""}">${esc(hanzi)}</span>` +
    `<span class="block text-[0.7rem]">${esc(pinyin)}</span>` +
    // 点, 花, 过 are two words each: their part of speech tells which.
    (HOMOGRAPHS.has(hanzi) ? `<span class="block text-[0.65rem] italic">${esc(posLabel(pos))}</span>` : "") +
    (inside ? `<span lang="zh-CN" class="block font-hanzi text-[0.65rem]">en ${esc(inside)}</span>` : "") +
    "</a></li>"
  );
}

export function HskList() {
  const progress = useProgress();
  const summary = useMemo(
    () => hskSummary([...practisedWords(progress)].flatMap((id) => wordById(id) ?? [])),
    [progress],
  );
  const [filter, setFilter] = useState<Filter>("todas");
  // 点 the classifier and 点 the verb count as two.
  const known = HSK.filter((w) => summary.known.has(w.hanzi)).length;
  const shown = (w: HskWord) =>
    filter === "todas" ? true : summary.known.has(w.hanzi) === (filter === "conocidas");
  return (
    <div className="mt-3">
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "todas", label: filterLabel(HSK.length, "todas") },
          { value: "conocidas", label: filterLabel(known, "conocidas") },
          { value: "pendientes", label: filterLabel(HSK.length - known, "por aprender") },
        ]}
      />
      {[1, 2].map((level) => {
        const words = HSK.filter((w) => w.level === level && shown(w));
        return (
          <section
            key={level}
            aria-label={`Nivel ${level}`}
            // The second level isn't laid out until it comes near.
            className={cn(
              "mt-3",
              level === 2 && "[contain-intrinsic-size:auto_60rem] [content-visibility:auto]",
            )}
          >
            <h3 className="text-xs font-extrabold tracking-wide text-muted uppercase">
              {level === 1 ? "Nivel 1 · 300 palabras" : "Nivel 2 · 200 palabras más"}
            </h3>
            {words.length ? (
              <ul
                className="mt-2 flex flex-wrap gap-1.5"
                dangerouslySetInnerHTML={{ __html: words.map((w) => wordHtml(w, summary)).join("") }}
              />
            ) : (
              <p className="mt-1 text-sm text-muted">Ninguna.</p>
            )}
          </section>
        );
      })}
      <p className="mt-3 text-xs text-muted">
        La lista es la del HSK 2 del HSK 3.0 (temario de 2025): las 300 palabras del nivel 1 y las 200 del
        nivel 2. Una palabra cuenta como conocida si la has practicado o aparece dentro de otra que conoces
        (书 en 本书, 月 en 一月); 杯 cuenta por 杯子. Las palabras formadas solo por palabras de la lista
        (星期一, 本书) también cuentan como tuyas del HSK 2.
      </p>
    </div>
  );
}
