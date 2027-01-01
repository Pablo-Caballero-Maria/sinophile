// @vitest-environment jsdom
import { readFile } from "node:fs/promises";

import { fireEvent, render, screen, waitFor } from "@testing-library/preact";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Exercise } from "@/lib/exercises/types";
import { writeOverOutline } from "@/lib/exercises/words";

import { WriteExercise } from "./Write";

const shi = { id: "shi-10", hanzi: "十", pinyin: "shí", es: "diez", lesson: "1" };

beforeEach(() => {
  // jsdom has no canvas: the drawing isn't painted, only its strokes are kept.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(globalThis, "fetch").mockImplementation(
    async () => new Response(await readFile("src/generated/packs/strokes.txt", "utf8")),
  );
});
afterEach(() => vi.restoreAllMocks());

async function show() {
  const onAnswer = vi.fn();
  render(
    <WriteExercise
      exercise={writeOverOutline("write", shi) as Extract<Exercise, { type: "write" }>}
      answered={false}
      onAnswer={onAnswer}
      onSkip={vi.fn()}
      onPractice={vi.fn()}
    />,
  );
  const canvas = screen.getByLabelText("Zona de dibujo");
  const size = parseFloat(canvas.style.width);
  /** A straight stroke between two points of the box (0..1). */
  const stroke = (x1: number, y1: number, x2: number, y2: number) => {
    const at = (t: number) => ({
      pointerId: 1,
      clientX: (x1 + (x2 - x1) * t) * size,
      clientY: (y1 + (y2 - y1) * t) * size,
    });
    fireEvent.pointerDown(canvas, at(0));
    for (const t of [0.25, 0.5, 0.75, 1]) fireEvent.pointerMove(canvas, at(t));
    fireEvent.pointerUp(canvas, at(1));
  };
  const check = async () => {
    const button = screen.getByRole("button", { name: "Comprobar" });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
  };
  return { stroke, check, onAnswer };
}

it("accepts the strokes in any order and direction: only the shape counts", async () => {
  const { stroke, check, onAnswer } = await show();
  expect(screen.getByRole("button", { name: "Comprobar" })).toBeDisabled();
  stroke(0.5, 0.9, 0.5, 0.1); // the vertical one first, upwards
  stroke(0.9, 0.45, 0.1, 0.45); // and the horizontal one leftwards
  await check();
  expect(screen.getByText("La forma está bien")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ correct: true, solution: "十" }));
});

it("rejects another shape, unless the learner says it was right", async () => {
  const { stroke, check, onAnswer } = await show();
  stroke(0.1, 0.1, 0.9, 0.9);
  await check();
  expect(screen.getByText("La forma no se parece lo suficiente")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Creo que estaba bien" }));
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ correct: true }));
});

it("draws on an ordinary canvas: a `desynchronized` one was black on phones and tablets", async () => {
  await show();
  const { calls } = vi.mocked(HTMLCanvasElement.prototype.getContext).mock;
  expect(calls.length).toBeGreaterThan(0);
  for (const [type, options] of calls as unknown[][]) {
    expect(type).toBe("2d");
    expect(options ?? {}).not.toHaveProperty("desynchronized", true);
  }
});
