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
import { DEFAULT_PRACTICE, type PracticeConfig } from "@/lib/exercises/config";
import { emptyProgress } from "@/lib/progress/model";
import { progressStore } from "@/lib/progress/store";
import { DEFAULT_SETTINGS } from "@/lib/settings/model";
import { settingsStore } from "@/lib/settings/store";
import { createDataApi } from "@/worker/api";
import { connectDataWorker } from "@/worker/client";

import { SessionRunner } from "../session/Player";
import { PracticeSetup } from "./PracticeSetup";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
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

const startLink = () => screen.getAllByRole("link", { name: "Empezar" })[0]!;
const kindsHeading = () => screen.getByRole("heading", { name: /tipos? de ejercicio/ });

describe("the practice screen", () => {
  it("lists the kinds of exercise, without those the lessons have nothing for", async () => {
    renderWithProviders(<PracticeSetup urlLessons={null} words={[]} />);
    const fill = await screen.findByRole("checkbox", { name: /Completas una frase de clase/ });
    expect(fill.closest("label")).toHaveTextContent("No saldrá: nada de este tipo en esta selección.");
    expect(screen.getByRole("checkbox", { name: /Ves el pinyin y eliges el hanzi/ })).toBeChecked();
    expect(startLink()).toHaveAttribute("href", "/sesion?");
  });

  it("keeps out what isn't chosen, saves the choices and starts with them", async () => {
    renderWithProviders(<PracticeSetup urlLessons={null} words={[]} />);
    await screen.findByRole("checkbox", { name: /Oyes la palabra y eliges el hanzi/ });
    const before = Number(kindsHeading().textContent!.match(/\d+/)![0]);

    const seen = screen.getByRole("group", { name: "Lo que ves u oyes" });
    await userEvent.click(within(seen).getByRole("button", { name: "Sonido (escuchar)" }));
    expect(screen.queryByRole("checkbox", { name: /Oyes la palabra y eliges el hanzi/ })).toBeNull();
    expect(Number(kindsHeading().textContent!.match(/\d+/)![0])).toBeLessThan(before);
    expect(settingsStore.get().practice.prompts).toEqual(["hanzi", "pinyin", "meaning"]);

    await userEvent.click(screen.getByRole("checkbox", { name: /Ves el hanzi y eliges qué significa/ }));
    expect(settingsStore.get().practice.excluded).toEqual(["hanzi-meaning"]);
    expect(startLink()).toHaveAttribute("href", "/sesion?ves=hanzi,pinyin,meaning&sin=hanzi-meaning");
  });

  it("starts with the lesson it was opened with, until the lessons are changed", async () => {
    const [first, second] = LESSONS;
    renderWithProviders(<PracticeSetup urlLessons={[first!.id]} words={[]} />);
    const lessons = screen.getByRole("group", { name: "Lecciones que practicar" });
    expect(within(lessons).getByRole("button", { name: `Lección ${first!.number}` })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(lessons).getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "false");
    expect(startLink()).toHaveAttribute("href", `/sesion?l=${first!.id}`);
    await userEvent.click(within(lessons).getByRole("button", { name: `Lección ${second!.number}` }));
    expect(settingsStore.get().practice.lessons).toEqual([first!.id, second!.id]);
  });

  it("can't start without any kind of exercise", async () => {
    renderWithProviders(<PracticeSetup urlLessons={null} words={[]} />);
    const answers = screen.getByRole("group", { name: "Lo que respondes" });
    for (const name of [/^Hanzi/, /^Pinyin/, /^Significado/])
      await userEvent.click(within(answers).getByRole("button", { name }));
    expect(screen.queryByRole("link", { name: "Empezar" })).toBeNull();
    expect(screen.getAllByRole("button", { name: "Elige algún tipo de ejercicio" })[0]).toBeDisabled();
  });
});

describe("a practice session", () => {
  const words = VOCAB.slice(0, 6);
  // Only "Ves el hanzi y eliges qué significa".
  const config: PracticeConfig = {
    ...structuredClone(DEFAULT_PRACTICE),
    contents: ["words"],
    prompts: ["hanzi"],
    answers: ["meaning"],
    methods: ["choice"],
    words: words.map((w) => w.id),
  };

  it("goes on exercise after exercise, records the answers and ends with a summary", async () => {
    renderWithProviders(
      <SessionRunner config={config} sets={{}} sentences={[]} setupHref="/practicar" onRestart={vi.fn()} />,
    );
    for (let round = 0; round < 3; round++) {
      expect(screen.getByRole("heading", { name: "¿Qué significa?" })).toBeInTheDocument();
      // The right option is the meaning of the word shown (the longest whose hanzi are on the page).
      const page = screen.getByRole("main").textContent!;
      const shown = words
        .filter((w) => page.includes(w.hanzi))
        .sort((a, b) => b.hanzi.length - a.hanzi.length)[0]!;
      const meaning = new RegExp(shown.es.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      await userEvent.click(screen.getByRole("button", { name: meaning }));
      await userEvent.click(screen.getByRole("button", { name: "Comprobar" }));
      await userEvent.click(await screen.findByRole("button", { name: "Continuar" }));
    }
    expect(screen.getByText("3 respuestas · 100 % de aciertos")).toBeInTheDocument();
    const answered = Object.values(progressStore.get().items).reduce((n, item) => n + item.s, 0);
    expect(answered).toBe(3);

    await userEvent.click(screen.getByRole("button", { name: /Terminar/ }));
    expect(screen.getByRole("heading", { name: "Sesión terminada" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("100%")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: "Cambiar ejercicios" })).toHaveAttribute("href", "/practicar");
  });

  it("says so when the choices leave nothing to practise", () => {
    renderWithProviders(
      <SessionRunner
        config={{ ...config, methods: [] }}
        sets={{}}
        sentences={[]}
        setupHref="/practicar"
        onRestart={vi.fn()}
      />,
    );
    expect(screen.getByText("Nada que practicar con esta selección")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cambiar los ejercicios" })).toHaveAttribute(
      "href",
      "/practicar",
    );
  });
});
