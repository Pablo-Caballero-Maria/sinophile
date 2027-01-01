/**
 * Free-hand drawing surface for hanzi, tuned for iPad + Apple Pencil: pointer events with
 * coalesced points, only the new piece of the line is painted, no scrolling while drawing, and palm
 * rejection (once a pencil is detected, finger touches are ignored when "solo lápiz" is enabled in
 * settings).
 */
import type { Ref, TargetedPointerEvent } from "preact";
import { useImperativeHandle, useLayoutEffect, useRef } from "preact/hooks";
import type { Point } from "@/lib/drawing";
import { useSettings } from "@/lib/settings/store";
import { RiceGrid, themeColor } from "./Hanzi";

export interface DrawingCanvasHandle {
  strokes(): Point[][];
  undo(): void;
  clear(): void;
}

let penDetected = false; // shared across canvases for the whole visit

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Paints a stroke from its point `from` on: smoothed, through the midpoints. */
function paint(ctx: CanvasRenderingContext2D, stroke: readonly Point[], from: number) {
  const first = stroke[0]!;
  ctx.beginPath();
  if (stroke.length === 1) {
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(first.x + 0.1, first.y);
  } else {
    const i = Math.max(1, from);
    const start = i === 1 ? first : middle(stroke[i - 2]!, stroke[i - 1]!);
    ctx.moveTo(start.x, start.y);
    for (let k = i; k < stroke.length; k++) {
      const previous = stroke[k - 1]!;
      const end = middle(previous, stroke[k]!);
      ctx.quadraticCurveTo(previous.x, previous.y, end.x, end.y);
    }
  }
  ctx.stroke();
}

export function DrawingCanvas({
  size,
  disabled,
  strokeColors,
  onChange,
  ref,
}: {
  size: number;
  disabled?: boolean;
  /** Per-stroke colours (once corrected: the right strokes green, the wrong ones red). */
  strokeColors?: string[];
  onChange?: (count: number) => void;
  ref?: Ref<DrawingCanvasHandle>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const context = useRef<CanvasRenderingContext2D | null>(null);
  const strokes = useRef<Point[][]>([]);
  const active = useRef<number | null>(null);
  /** Where the canvas is while a stroke is being drawn (nothing moves meanwhile). */
  const corner = useRef<Point>({ x: 0, y: 0 });
  const penOnly = useSettings((s) => s.penOnly);

  /** Ready to paint with the text's colour. */
  const brush = (): CanvasRenderingContext2D | null => {
    const ctx = context.current;
    if (ctx) ctx.strokeStyle = themeColor("fg");
    return ctx;
  };

  const redraw = () => {
    const ctx = brush();
    if (!ctx) return;
    const fg = ctx.strokeStyle;
    ctx.clearRect(0, 0, size, size);
    strokes.current.forEach((stroke, i) => {
      ctx.strokeStyle = strokeColors?.[i] ?? fg;
      paint(ctx, stroke, 0);
    });
  };

  useImperativeHandle(ref, () => ({
    strokes: () => strokes.current,
    undo: () => {
      strokes.current = strokes.current.slice(0, -1);
      redraw();
      onChange?.(strokes.current.length);
    },
    clear: () => {
      strokes.current = [];
      redraw();
      onChange?.(0);
    },
  }));

  // The backing store has the screen's pixels, for crisp lines on retina screens.
  useLayoutEffect(() => {
    const el = canvas.current!;
    const dpr = window.devicePixelRatio || 1;
    el.width = size * dpr;
    el.height = size * dpr;
    // Never `desynchronized` (painting without waiting for the next frame): it isn't for a canvas that shows
    // what's under it and has something over it, and phones and tablets showed it black.
    const ctx = el.getContext("2d");
    context.current = ctx;
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(6, size / 26);
  }, [size]);
  useLayoutEffect(redraw, [size, strokeColors]);

  const point = (e: PointerEvent): Point => ({
    x: e.clientX - corner.current.x,
    y: e.clientY - corner.current.y,
  });

  const onDown = (e: TargetedPointerEvent<HTMLCanvasElement>) => {
    if (disabled || active.current !== null) return;
    if (e.pointerType === "pen") penDetected = true;
    if (penOnly && penDetected && e.pointerType === "touch") return; // palm rejection
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* capture is a nicety (keeps strokes going outside the box) */
    }
    active.current = e.pointerId;
    const { left, top } = e.currentTarget.getBoundingClientRect();
    corner.current = { x: left, y: top };
    const stroke = [point(e)];
    strokes.current = [...strokes.current, stroke];
    const ctx = brush();
    if (ctx) paint(ctx, stroke, 0);
  };

  const onMove = (e: TargetedPointerEvent<HTMLCanvasElement>) => {
    if (active.current !== e.pointerId) return;
    const stroke = strokes.current[strokes.current.length - 1]!;
    const from = stroke.length;
    const events = e.getCoalescedEvents?.() ?? [];
    for (const event of events.length ? events : [e]) stroke.push(point(event));
    if (context.current) paint(context.current, stroke, from);
  };

  const onUp = (e: TargetedPointerEvent<HTMLCanvasElement>) => {
    if (active.current !== e.pointerId) return;
    active.current = null;
    onChange?.(strokes.current.length);
  };

  const box = { width: `${size}px`, height: `${size}px` };
  return (
    <div className="relative rounded-2xl bg-surface" style={box}>
      <RiceGrid />
      <canvas
        ref={canvas}
        className="relative touch-none select-none"
        style={box}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        aria-label="Zona de dibujo"
      />
    </div>
  );
}
