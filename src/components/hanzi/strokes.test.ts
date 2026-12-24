import { expect, it } from "vitest";

import { strokeOrderHtml } from "./strokes";

it("draws the strokes of the radical in red, and the others in the colour of the text", () => {
  const line = (x: number) => [
    [x, 0],
    [x, 100],
  ];
  const data = { strokes: ["M0 0L1 1Z", "M2 2L3 3Z", "M4 4L5 5Z"], medians: [line(0), line(2), line(4)] };
  const red = (html: string) =>
    [...html.matchAll(/<path clip-path="[^"]*-(\d+)\)"[^>]*>/g)]
      .filter(([path]) => path.includes('stroke="var(--color-brand)"'))
      .map(([, i]) => Number(i));
  expect(red(strokeOrderHtml({ ...data, radical: [0, 2] }))).toEqual([0, 2]);
  expect(red(strokeOrderHtml(data))).toEqual([]);
});
