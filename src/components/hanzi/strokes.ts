/**
 * Characters drawn from their stroke data (lib/strokes.ts), as SVG markup, and the looping
 * animation of their stroke order: each stroke is its centre line, wide and clipped by its outline,
 * uncovered from beginning to end, the radical's in red. The animations are declared once and the
 * browser runs them.
 */
import { STROKE_TRANSFORM, type StrokeData } from "@/lib/strokes";

/** A character whole, optionally with a colour per stroke. */
export const characterHtml = ({ strokes }: StrokeData, colors?: readonly string[]): string =>
  `<g transform="${STROKE_TRANSFORM}">${strokes.map((d, i) => `<path d="${d}" fill="${colors?.[i] ?? "currentColor"}"/>`).join("")}</g>`;

/** Width of the centre line: enough to cover any stroke. */
const LINE_WIDTH = 200;

const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);

/** The centre line, starting a little earlier so that its round end covers the whole beginning. */
function centreLine(median: readonly number[][]): number[][] {
  const [first, second] = median;
  if (!first || !second) return [...median];
  const by = LINE_WIDTH / 2 / (distance(first, second) || 1);
  return [
    [first[0]! + (first[0]! - second[0]!) * by, first[1]! + (first[1]! - second[1]!) * by],
    ...median.slice(1),
  ];
}

/** Each drawing has its own ids: the same character may be in two pages at once (lib/ahead.ts). */
let drawings = 0;

/** The character in a square box with some margin: its outline in grey and its strokes, still to be drawn. */
export function strokeOrderHtml({ strokes, medians, radical }: StrokeData): string {
  const id = `s${drawings++}`;
  const outline = strokes.map((d) => `<path d="${d}"/>`).join("");
  const lines = medians
    .map((median, i) => {
      const points = centreLine(median);
      const length = Math.ceil(points.reduce((sum, p, k) => (k ? sum + distance(points[k - 1]!, p) : 0), 0));
      return `<clipPath id="${id}-${i}"><path d="${strokes[i]}"/></clipPath><path clip-path="url(#${id}-${i})" d="M${points.map((p) => p.map((n) => Math.round(n)).join(" ")).join("L")}" stroke-dasharray="${length} ${length + LINE_WIDTH}" stroke-dashoffset="${length}" data-length="${length}"${radical?.includes(i) ? ' stroke="var(--color-brand)"' : ""}/>`;
    })
    .join("");
  return (
    `<svg viewBox="-70 -70 1164 1164" class="relative h-full w-full" aria-hidden="true"><g transform="${STROKE_TRANSFORM}">` +
    `<g fill="var(--color-line)">${outline}</g><g fill="none" stroke="var(--color-fg)" stroke-width="${LINE_WIDTH}" stroke-linecap="round">${lines}</g></g></svg>`
  );
}

/** Between two strokes, and before starting again (ms). */
const BETWEEN_STROKES = 250;
const BETWEEN_LOOPS = 1500;

/** Draws the strokes of `strokeOrderHtml` one after another, again and again, until the element goes. */
export function animateStrokes(box: Element): void {
  const lines = [...box.querySelectorAll<SVGPathElement>("[data-length]")];
  if (!lines.length || !lines[0]!.animate) return;
  // The longer a stroke, the longer it takes.
  const durations = lines.map((line) => (Number(line.dataset.length) + 600) / 3);
  const total = durations.reduce((sum, ms) => sum + ms + BETWEEN_STROKES, BETWEEN_LOOPS);
  let start = 0;
  lines.forEach((line, i) => {
    const hidden = `${line.dataset.length}`;
    const end = start + durations[i]!;
    line.animate(
      [
        { strokeDashoffset: hidden, offset: 0 },
        { strokeDashoffset: hidden, offset: start / total, easing: "cubic-bezier(0.37, 0, 0.63, 1)" },
        { strokeDashoffset: "0", offset: end / total },
        { strokeDashoffset: "0", offset: 1 },
      ],
      { duration: total, iterations: Infinity },
    );
    start = end + BETWEEN_STROKES;
  });
}
