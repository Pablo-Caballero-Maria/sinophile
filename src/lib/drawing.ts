/**
 * Free-hand drawing helpers: the points of a stroke and the SVG path that draws them, smoothed like
 * the canvas (components/DrawingCanvas.tsx), for the previews of free drawing.
 */
export interface Point {
  x: number;
  y: number;
}

/** SVG path of a drawn stroke, smoothed like the canvas: quadratic curves through the midpoints. */
export function strokePath(stroke: Point[]): string {
  if (stroke.length === 0) return "";
  const [first] = stroke;
  if (stroke.length === 1) return `M${first.x} ${first.y}L${first.x} ${first.y}`; // a dot, thanks to the round caps
  const curves = stroke.slice(1).map((p, i) => {
    const prev = stroke[i];
    return `Q${prev.x} ${prev.y} ${(prev.x + p.x) / 2} ${(prev.y + p.y) / 2}`;
  });
  return `M${first.x} ${first.y}${curves.join("")}`;
}
