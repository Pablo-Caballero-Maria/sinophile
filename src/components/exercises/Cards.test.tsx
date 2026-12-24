// @vitest-environment jsdom
import { readFile } from "node:fs/promises";

import { render, screen } from "@testing-library/preact";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sentenceCard } from "@/lib/exercises/sentences";
import type { Exercise, SentenceItem } from "@/lib/exercises/types";
import { wordCard } from "@/lib/exercises/words";
import { DEFAULT_SETTINGS } from "@/lib/settings/model";
import { settingsStore } from "@/lib/settings/store";
import { applySettings } from "@/lib/settings/theme";
import { speak } from "@/lib/speech";

import { FlashcardExercise } from "./Cards";

vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()),
  speak: vi.fn(() => Promise.resolve()),
}));

const word = { id: "diannao", hanzi: "电脑", pinyin: "diànnǎo", es: "ordenador", lesson: "7" };
const phrase: SentenceItem = {
  zh: ["我", "有", "电脑", "。"],
  pinyin: "Wǒ yǒu diànnǎo.",
  translation: "Tengo un ordenador.",
  source: "tatoeba:123",
  words: ["wo", "you", "diannao"],
  lesson: "7",
};

function show(card: Exercise) {
  const onPractice = vi.fn();
  const { container } = render(
    <FlashcardExercise
      exercise={card as Extract<Exercise, { type: "flashcard" }>}
      answered={false}
      onAnswer={vi.fn()}
      onSkip={vi.fn()}
      onPractice={onPractice}
    />,
  );
  return { onPractice, container };
}

beforeEach(() => vi.mocked(speak).mockClear());
afterEach(() => {
  settingsStore.set(DEFAULT_SETTINGS);
  applySettings(DEFAULT_SETTINGS);
});

describe("FlashcardExercise", () => {
  it("shows the Spanish alone and turns to the hanzi and the pinyin", async () => {
    const { container } = show(wordCard("card", word));
    expect(screen.getByText("ordenador")).toBeInTheDocument();
    expect(container).not.toHaveTextContent("电脑");
    expect(container).not.toHaveTextContent("diànnǎo");
    await userEvent.click(screen.getByRole("button", { name: "ordenador. Girar la tarjeta" }));
    expect(container).toHaveTextContent("电脑");
    expect(container).toHaveTextContent("diànnǎo");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("only has «Siguiente» once turned: nothing to grade", async () => {
    const { onPractice } = show(wordCard("card", word));
    expect(screen.queryByRole("button", { name: "Siguiente" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Girar" }));
    expect(screen.queryByRole("button", { name: /sabía/ })).toBeNull();
    expect(onPractice).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(onPractice).toHaveBeenCalledOnce();
  });

  it("turns and goes on with Enter", async () => {
    const { onPractice, container } = show(wordCard("card", word));
    await userEvent.keyboard("{Enter}");
    expect(container).toHaveTextContent("电脑");
    await userEvent.keyboard("{Enter}");
    expect(onPractice).toHaveBeenCalledOnce();
  });

  it("shows a sentence the same way, with the source of a real phrase on the back", async () => {
    const { container } = show(sentenceCard("card", phrase));
    expect(container).toHaveTextContent("Tengo un ordenador.");
    expect(container).not.toHaveTextContent("我");
    expect(screen.queryByRole("link")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Girar" }));
    expect(container).toHaveTextContent("我有电脑。");
    expect(container).toHaveTextContent("Wǒ yǒu diànnǎo.");
    expect(screen.getByRole("link", { name: /Fuente: Tatoeba/ })).toHaveAttribute(
      "href",
      "https://tatoeba.org/es/sentences/show/123",
    );
  });

  it("reads it aloud on turning, unless the settings say not to", async () => {
    show(wordCard("card", word));
    await userEvent.click(screen.getByRole("button", { name: "Girar" }));
    await vi.waitFor(() => expect(speak).toHaveBeenCalledWith("电脑"));
  });

  it("is quiet without automatic audio, and has no sound at all in silent mode", async () => {
    const settings = { ...DEFAULT_SETTINGS, autoplayAudio: false, silentMode: true };
    settingsStore.set(settings);
    applySettings(settings);
    // The buttons are hidden by the styles.
    const styles = await readFile("src/styles.css", "utf8");
    const rule = document.createElement("style");
    rule.textContent = /\[data-silent\] \[data-speaker\] \{[^}]*\}/.exec(styles)![0];
    document.head.append(rule);
    show(wordCard("card", word));
    await userEvent.click(screen.getByRole("button", { name: "Girar" }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(speak).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Escuchar/ })).toBeNull();
    rule.remove();
    expect(screen.getAllByRole("button", { name: /Escuchar/ })).toHaveLength(2);
  });
});
