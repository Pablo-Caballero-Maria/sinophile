// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { sentenceCard } from "@/lib/exercises/sentences";
import type { CardFront, Exercise } from "@/lib/exercises/types";
import { flashcard } from "@/lib/exercises/words";
import { DEFAULT_SETTINGS } from "@/lib/settings/model";
import { settingsStore } from "@/lib/settings/store";

import type { Phrase } from "@/lib/types";

import { FlashcardExercise, PhraseCardExercise } from "./Cards";

vi.mock("@/lib/speech", async (original) => ({
  ...(await original<typeof import("@/lib/speech")>()),
  speak: vi.fn(() => Promise.resolve()),
}));

const word = { id: "diannao", hanzi: "电脑", pinyin: "diànnǎo", es: "ordenador", lesson: "7" };

function show(front: CardFront) {
  const onAnswer = vi.fn();
  const card = flashcard("card", word, front) as Extract<Exercise, { type: "flashcard" }>;
  render(
    <FlashcardExercise
      exercise={card}
      answered={false}
      onAnswer={onAnswer}
      onSkip={vi.fn()}
      onPractice={vi.fn()}
    />,
  );
  return onAnswer;
}

afterEach(() => settingsStore.set(DEFAULT_SETTINGS));

describe("FlashcardExercise", () => {
  it("starts with the Spanish and turns to the hanzi, the pinyin and the sound", async () => {
    show("es");
    const card = screen.getByRole("button", { name: "Dar la vuelta a la tarjeta" });
    expect(card).toHaveTextContent("ordenador");
    expect(card).not.toHaveTextContent("diànnǎo");
    await userEvent.click(card);
    expect(card).toHaveTextContent("diànnǎo");
    expect(screen.getAllByRole("button", { name: /Escuchar/ }).length).toBeGreaterThan(0);
  });

  it("starts with the pinyin and shows the rest, the meaning included", async () => {
    const onAnswer = show("pinyin");
    expect(screen.getByRole("button", { name: "Dar la vuelta a la tarjeta" })).not.toHaveTextContent(
      "ordenador",
    );
    await userEvent.click(screen.getByRole("button", { name: "Mostrar respuesta" }));
    expect(screen.getByText("ordenador")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Me la sabía" }));
    expect(onAnswer).toHaveBeenCalledWith({ correct: true });
  });

  it("starts with the sound: nothing written until it turns", async () => {
    show("audio");
    const card = screen.getByRole("button", { name: "Dar la vuelta a la tarjeta" });
    expect(card).toHaveTextContent("Escucha la palabra");
    expect(card).not.toHaveTextContent("电");
    expect(card).not.toHaveTextContent("ordenador");
    await userEvent.click(card);
    expect(screen.getByText("ordenador")).toBeInTheDocument();
  });
});

const phrase: Phrase = {
  zh: ["我", "有", "电脑", "。"],
  pinyin: "Wǒ yǒu diànnǎo.",
  translation: "I have a computer.",
  lang: "en",
  source: "tatoeba:123",
  words: ["wo", "you", "diannao"],
  lesson: "7",
};

function showPhrase(front: CardFront, p: Phrase = phrase) {
  const onAnswer = vi.fn();
  const card = sentenceCard("card", p, front) as Extract<Exercise, { type: "phrasecard" }>;
  render(
    <PhraseCardExercise
      exercise={card}
      answered={false}
      onAnswer={onAnswer}
      onSkip={vi.fn()}
      onPractice={vi.fn()}
    />,
  );
  return onAnswer;
}

describe("PhraseCardExercise", () => {
  it("starts with the translation, marked when it is the English one, and turns to the phrase", async () => {
    showPhrase("es");
    expect(screen.getByText("¿Cómo se dice en chino?")).toBeInTheDocument();
    const card = screen.getByRole("button", { name: "Dar la vuelta a la tarjeta" });
    expect(card).toHaveTextContent("ENI have a computer.");
    expect(card).not.toHaveTextContent("我");
    await userEvent.click(card);
    expect(card).toHaveTextContent("我有电脑。");
    expect(card).toHaveTextContent("Wǒ yǒu diànnǎo.");
  });

  it("starts with the hanzi and shows the source of the phrase on the back", async () => {
    const onAnswer = showPhrase("hanzi", { ...phrase, translation: "Tengo un ordenador.", lang: "es" });
    const card = screen.getByRole("button", { name: "Dar la vuelta a la tarjeta" });
    expect(card).toHaveTextContent("我有电脑。");
    expect(card).not.toHaveTextContent("Tengo");
    expect(screen.queryByRole("link")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Mostrar respuesta" }));
    expect(card).toHaveTextContent("Tengo un ordenador.");
    expect(card).not.toHaveTextContent("EN");
    expect(screen.getByRole("link", { name: /Fuente: Tatoeba/ })).toHaveAttribute(
      "href",
      "https://tatoeba.org/es/sentences/show/123",
    );
    await userEvent.click(screen.getByRole("button", { name: "No me la sabía" }));
    expect(onAnswer).toHaveBeenCalledWith({ correct: false });
  });

  it("starts with the sound of the phrase: nothing written until it turns", async () => {
    showPhrase("audio");
    const card = screen.getByRole("button", { name: "Dar la vuelta a la tarjeta" });
    expect(card).toHaveTextContent("Escucha la frase");
    expect(card).not.toHaveTextContent("我");
    await userEvent.click(card);
    expect(card).toHaveTextContent("I have a computer.");
  });
});
