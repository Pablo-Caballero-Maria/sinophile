/**
 * The correction of a hanzi drawn by hand, from memory or over its outline. Only the shape counts:
 * the strokes may come in any order, in any direction, joined or split. The drawing and the
 * reference strokes (their medians) become evenly spaced marks, each with the direction of its
 * line, and the marks of one are paired one to one with the closest ones of the other: what is
 * missing, out of place or scribbled over is left without a pair.
 *
 * Coordinates: everything is converted to a 1024×1024 box with y pointing down.
 * The learner's drawing is first normalised (translated and scaled) so its bounding box fits the
 * reference character's, which forgives drawing it small, off-centre or a bit wide or narrow.
 */
export interface Point {
  x: number;
  y: number;
}

export interface DrawingGrade {
  /** Per drawn stroke: is it part of the character (true) or out of place (false)? */
  drawnOk: boolean[];
  /** Per stroke of the character: is it in the drawing? */
  strokeOk: boolean[];
  /** How much the shapes match, 0..1. */
  score: number;
  passed: boolean;
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Reference medians in screen space (y down). */
export const mediansToScreen = (medians: number[][][]): Point[][] =>
  medians.map((m) => m.map(([x, y]) => ({ x, y: 900 - y })));

function length(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i]);
  return total;
}

/** Resamples a polyline to `n` evenly spaced points. */
function resample(points: Point[], n: number): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array.from({ length: n }, () => points[0]);
  const step = length(points) / (n - 1) || 1;
  const out: Point[] = [points[0]];
  let carried = 0;
  for (let i = 1; i < points.length && out.length < n; i++) {
    let a = points[i - 1];
    const b = points[i];
    let segment = dist(a, b);
    while (carried + segment >= step && out.length < n) {
      const t = (step - carried) / segment;
      a = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      out.push(a);
      segment = dist(a, b);
      carried = 0;
    }
    carried += segment;
  }
  while (out.length < n) out.push(points[points.length - 1]);
  return out;
}

function bounds(strokes: Point[][]) {
  const all = strokes.flat();
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** How much wider or narrower than the character a drawing may be before its proportions count as wrong. */
const MAX_STRETCH = 1.3;
/** A side under this share of the other one makes a thin character (一). */
const THIN = 0.25;

/** Fits the learner's strokes into the reference bounding box (centred, forgiving slightly off proportions). */
function normalise(user: Point[][], reference: Point[][]): Point[][] {
  const u = bounds(user);
  const r = bounds(reference);
  const fit = (from: number, to: number) => Math.max(to, 1) / Math.max(from, 1);
  const [width, height] = [r.maxX - r.minX, r.maxY - r.minY];
  const [byWidth, byHeight] = [fit(u.maxX - u.minX, width), fit(u.maxY - u.minY, height)];
  // Of a thin character (一) only the long side says how big it was drawn.
  const fx = width < height * THIN ? byHeight : byWidth;
  const fy = height < width * THIN ? byWidth : byHeight;
  // Each scale stays close to the smaller one, up to 4 (a tiny drawing isn't blown up without end).
  const s = Math.min(fx, fy, 4);
  const sx = Math.min(fx, s * MAX_STRETCH);
  const sy = Math.min(fy, s * MAX_STRETCH);
  const ucx = (u.minX + u.maxX) / 2;
  const ucy = (u.minY + u.maxY) / 2;
  const rcx = (r.minX + r.maxX) / 2;
  const rcy = (r.minY + r.maxY) / 2;
  return user.map((stroke) => stroke.map((p) => ({ x: rcx + (p.x - ucx) * sx, y: rcy + (p.y - ucy) * sy })));
}

/** A point of a stroke, with the direction its line has there (a unit vector; none, 0, in a dot). */
interface Mark extends Point {
  dx: number;
  dy: number;
  /** Index of its stroke. */
  stroke: number;
}

/*
 * How strict it is. Tried on every character of the course with simulated handwriting (strokes
 * moved, turned, stretched, wavy, joined and in any order): it accepts 99 % of the ordinary one and
 * 93 % of a careless one, no scribbles, and takes one character for another in 0.7 % of the pairs.
 */

/** Distance between the marks of a line. */
const SPACING = 32;
/** How far a mark may be from its pair… */
const TOLERANCE = 160;
/** …counting this much more when their lines cross at right angles. */
const CROSSING = 260;
/** The share of the marks of both shapes that must be paired… */
const PASS = 0.8;
/** …and the share of a stroke's under which it is missing (or out of place). */
const STROKE_PASS = 0.35;

/** The marks of a stroke, evenly spaced along it. */
function marksOf(stroke: Point[], index: number): Mark[] {
  const points = resample(stroke, Math.max(3, Math.round(length(stroke) / SPACING) + 1));
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const d = dist(a, b) || 1;
    return { ...p, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d, stroke: index };
  });
}

/** Pairs the marks of two shapes one to one, the closest first: which ones of each have a pair. */
function pairUp(a: Mark[], b: Mark[]): [boolean[], boolean[]] {
  const candidates: { cost: number; i: number; j: number }[] = [];
  a.forEach((m, i) =>
    b.forEach((n, j) => {
      const distance = dist(m, n);
      if (distance >= TOLERANCE) return;
      const isDot = m.dx === 0 && m.dy === 0; // tapped: it goes in any direction
      const cost = distance + (isDot ? 0 : CROSSING * (1 - Math.abs(m.dx * n.dx + m.dy * n.dy)));
      if (cost < TOLERANCE) candidates.push({ cost, i, j });
    }),
  );
  const inA = a.map(() => false);
  const inB = b.map(() => false);
  for (const { i, j } of candidates.sort((x, y) => x.cost - y.cost))
    if (!inA[i] && !inB[j]) inA[i] = inB[j] = true;
  return [inA, inB];
}

/** Per stroke, whether enough of its marks have a pair. */
const strokesOk = (marks: Mark[], paired: boolean[], strokes: number): boolean[] =>
  Array.from({ length: strokes }, (_, stroke) => {
    const own = paired.filter((_, i) => marks[i].stroke === stroke);
    return own.filter(Boolean).length / own.length >= STROKE_PASS;
  });

/** At most one stroke in every eight may be missing or out of place: none in a simple character. */
const fewWrong = (oks: boolean[]) => oks.filter((ok) => !ok).length <= Math.floor(oks.length / 8);

/** Grades the shape of a whole character drawn in a square canvas of `size` px. */
export function gradeDrawing(strokesPx: Point[][], size: number, medians: number[][][]): DrawingGrade {
  const reference = mediansToScreen(medians);
  if (strokesPx.length === 0)
    return { drawnOk: [], strokeOk: reference.map(() => false), score: 0, passed: false };
  const scaled = strokesPx.map((s) => s.map((p) => ({ x: (p.x / size) * 1024, y: (p.y / size) * 1024 })));
  const drawn = normalise(scaled, reference).flatMap(marksOf);
  const expected = reference.flatMap(marksOf);
  const [drawnPaired, expectedPaired] = pairUp(drawn, expected);
  const drawnOk = strokesOk(drawn, drawnPaired, strokesPx.length);
  const strokeOk = strokesOk(expected, expectedPaired, reference.length);
  const score = (2 * drawnPaired.filter(Boolean).length) / (drawn.length + expected.length);
  return { drawnOk, strokeOk, score, passed: score >= PASS && fewWrong(strokeOk) && fewWrong(drawnOk) };
}
