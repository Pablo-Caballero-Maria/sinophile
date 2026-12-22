// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expose } from "comlink";
import { domAnimation, LazyMotion } from "motion/react";
import type { ReactNode } from "react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { accountStore } from "@/lib/account/client";
import { LESSONS, VOCAB } from "@/lib/data/vocab";
import type { PracticeConfig } from "@/lib/exercises/config";
import * as generate from "@/lib/exercises/generate";
import { OTHER_KINDS } from "@/lib/exercises/kinds";
import { emptyProgress } from "@/lib/progress/model";
import { progressStore } from "@/lib/progress/store";
import { DEFAULT_SETTINGS } from "@/lib/settings/model";
import { settingsStore } from "@/lib/settings/store";
import { createDataApi } from "@/worker/api";
import { connectDataWorker } from "@/worker/client";

import { SessionRunner } from "../session/Player";
import { PracticeSetup } from "./PracticeSetup";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/exercises/generate", { spy: true });
vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()),
  speak: vi.fn(() => Promise.resolve()),
}));

// The data worker, played by one end of a MessageChannel: the lessons without exercises or phrases.
const channel = new MessageChannel();
beforeAll(() => {
  expose(
    createDataApi(async () => ({})),
    channel.port1,
  );
  connectDataWorker(() => channel.port2);
});
afterAll(() => {
  connectDataWorker();
  channel.port1.close();
  channel.port2.close();
});

beforeEach(() => {
  settingsStore.load(structuredClone(DEFAULT_SETTINGS));
  progressStore.load(emptyProgress());
  accountStore.load({ status: "guest", username: null, save: "idle", expired: false });
});

function renderWithProviders(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LazyMotion features={domAnimation}>{ui}</LazyMotion>
    </QueryClientProvider>,
  );
}

const link = (name: string) => screen.getByRole("link", { name });
const lessonsGroup = () => within(screen.getByRole("group", { name: "Lecciones" }));
const cardsGroup = () => within(screen.getByRole("group", { name: "Tarjetas de" }));

describe("the practice screen", () => {
  it("has the lessons and two buttons, one per mode, and nothing else to set up", () => {
    renderWithProviders(<PracticeSetup urlLessons={null} />);
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual(["Modo clase", "Modo infinito"]);
    expect(link("Modo clase")).toHaveAttribute("href", "/sesion?modo=clase");
    expect(link("Modo infinito")).toHaveAttribute("href", "/sesion?modo=infinito");
    expect(lessonsGroup().getAllByRole("button")).toHaveLength(LESSONS.length + 1);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1); // silent mode
  });

  it("chooses words or sentences for the cards of the infinite mode, always one at least", async () => {
    renderWithProviders(<PracticeSetup urlLessons={null} />);
    await userEvent.click(cardsGroup().getByRole("button", { name: "Palabras" }));
    expect(link("Modo infinito")).toHaveAttribute("href", "/sesion?modo=infinito&contenido=sentences");
    expect(link("Modo clase")).toHaveAttribute("href", "/sesion?modo=clase");
    expect(settingsStore.get().practice.contents).toEqual(["sentences"]);
    await userEvent.click(cardsGroup().getByRole("button", { name: "Frases" }));
    expect(settingsStore.get().practice.contents).toEqual(["sentences"]);
  });

  it("starts with the lesson it was opened with, until the lessons are changed", async () => {
    const [first, second] = LESSONS;
    renderWithProviders(<PracticeSetup urlLessons={[first!.id]} />);
    const button = (name: string) => lessonsGroup().getByRole("button", { name });
    expect(button(`Lección ${first!.number}`)).toHaveAttribute("aria-pressed", "true");
    expect(button("Todas")).toHaveAttribute("aria-pressed", "false");
    expect(link("Modo clase")).toHaveAttribute("href", `/sesion?modo=clase&l=${first!.id}`);
    await userEvent.click(button(`Lección ${second!.number}`));
    expect(settingsStore.get().practice.lessons).toEqual([first!.id, second!.id]);
    expect(link("Modo infinito")).toHaveAttribute(
      "href",
      `/sesion?modo=infinito&l=${first!.id},${second!.id}`,
    );
    await userEvent.click(button("Todas"));
    expect(settingsStore.get().practice.lessons).toEqual([]);
  });
});

describe("a practice session", () => {
  const words = VOCAB.slice(0, 6);
  const config: PracticeConfig = {
    mode: "infinito",
    lessons: [],
    contents: ["words"],
    words: words.map((w) => w.id),
  };
  const run = (patch: Partial<PracticeConfig> = {}) =>
    renderWithProviders(
      <SessionRunner config={{ ...config, ...patch }} sets={{}} sentences={[]} onRestart={vi.fn()} />,
    );

  it("«infinito» turns card after card without grading them, and leaves without a summary", async () => {
    run();
    for (let round = 1; round <= 3; round++) {
      await userEvent.click(screen.getByRole("button", { name: "Girar" }));
      await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
      expect(screen.getByText(round === 1 ? "1 tarjeta" : `${round} tarjetas`)).toBeInTheDocument();
    }
    expect(progressStore.get().items).toEqual({});
    await userEvent.click(screen.getByRole("button", { name: "Salir" }));
    expect(push).toHaveBeenCalledWith("/");
    expect(screen.queryByRole("heading", { name: "Sesión terminada" })).toBeNull();
  });

  it("«clase» goes on exercise after exercise, records the answers and ends with a summary", async () => {
    // Only "Ves el hanzi y eliges qué significa", so that the test can answer it.
    const kind = OTHER_KINDS.find((k) => k.id === "hanzi-meaning")!;
    vi.spyOn(generate, "sessionKinds").mockReturnValueOnce([[kind]]);
    run({ mode: "clase", words: [], lessons: [LESSONS[0]!.id] });
    for (let round = 0; round < 3; round++) {
      expect(screen.getByRole("heading", { name: "¿Qué significa?" })).toBeInTheDocument();
      // The right option is the meaning of the word shown (the longest whose hanzi are on the page).
      const page = screen.getByRole("main").textContent!;
      const shown = LESSONS[0]!.words
        .filter((w) => page.includes(w.hanzi))
        .sort((a, b) => b.hanzi.length - a.hanzi.length)[0]!;
      await userEvent.click(
        screen.getByRole("button", { name: (name) => name.replace(/^\d/, "") === shown.es }),
      );
      await userEvent.click(screen.getByRole("button", { name: "Comprobar" }));
      await userEvent.click(await screen.findByRole("button", { name: "Continuar" }));
    }
    expect(screen.getByText("3 respuestas · 100 % de aciertos")).toBeInTheDocument();
    const answered = Object.values(progressStore.get().items).reduce((n, item) => n + item.s, 0);
    expect(answered).toBe(3);

    await userEvent.click(screen.getByRole("button", { name: /Terminar/ }));
    expect(screen.getByRole("heading", { name: "Sesión terminada" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("100%")).toBeInTheDocument());
    expect(link("Cambiar de modo")).toHaveAttribute("href", `/practicar?l=${LESSONS[0]!.id}`);
  });

  it("says so when there is nothing to practise", () => {
    run({ contents: ["sentences"], words: [] });
    expect(screen.getByText("Nada que practicar con esta selección")).toBeInTheDocument();
    expect(link("Volver")).toHaveAttribute("href", "/practicar");
  });
});
