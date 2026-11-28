"use client";
/**
 * Word introduction card and self-graded flashcards. A flashcard starts on one face of a word or
 * of a real phrase (the Spanish, the hanzi, the pinyin or its sound) and its back shows the rest.
 */
import { ExternalLink, Volume2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { AnswerResult, CardFront, Exercise } from "@/lib/exercises/types";
import { sourceCredit } from "@/lib/phrases/sources";
import { useSettings } from "@/lib/settings/store";
import { speak } from "@/lib/speech";
import { hanChars } from "@/lib/text";
import type { Phrase } from "@/lib/types";
import { Hanzi, Pinyin, SentenceView, SpeakButton, StrokeOrder } from "../Hanzi";
import { Badge, Button } from "../UI";
import { Footer, Instruction, type ExerciseProps } from "./Common";

type Intro = Extract<Exercise, { type: "intro" }>;
type Flashcard = Extract<Exercise, { type: "flashcard" }>;
type PhraseCard = Extract<Exercise, { type: "phrasecard" }>;

export function IntroCard({ exercise: ex, onSkip }: ExerciseProps<Intro>) {
  const autoplayAudio = useSettings((s) => s.autoplayAudio);
  const { word } = ex;
  return (
    <>
      <Badge className="mb-3 bg-brand-soft text-brand">✨ Palabra nueva</Badge>
      <div className="flex flex-col items-center gap-2 text-center">
        <Hanzi text={word.hanzi} pinyin={word.pinyin} className="text-8xl" />
        <Pinyin text={word.pinyin} className="text-2xl font-semibold" />
        <p className="text-2xl font-bold">{word.es}</p>
        <SpeakButton text={word.hanzi} autoPlay={autoplayAudio} className="mt-1" />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {hanChars(word.hanzi).map((c, i) => (
          <StrokeOrder key={`${c}-${i}`} char={c} size={96} />
        ))}
      </div>
      {ex.note && <p className="mt-6 rounded-2xl bg-gold-soft p-4 text-sm">💡 {ex.note}</p>}
      {ex.example && (
        <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
          <SentenceView sentence={ex.example} highlight={word.hanzi} size="text-xl" />
        </div>
      )}
      <Footer>
        <Button variant="primary" size="lg" full onClick={onSkip}>
          ¡Entendido!
        </Button>
      </Footer>
    </>
  );
}

/** The audio face: nothing written until the card turns. */
function ListenFace({ what }: { what: string }) {
  return (
    <span className="flex flex-col items-center gap-3 text-sky">
      <Volume2 size={72} aria-hidden />
      <span className="text-lg font-bold text-fg">Escucha {what}</span>
    </span>
  );
}

/**
 * A self-graded card: it shows `face`, turns to `back` and the learner says whether they knew it.
 * `speech` is the Chinese it reads aloud: as the question on the audio face, on turning otherwise.
 * `footnote` goes under the turned card (outside it, as the card is a button).
 */
function SelfGradedCard({
  instruction,
  front,
  face,
  back,
  speech,
  footnote,
  answered,
  onAnswer,
}: {
  instruction: string;
  front: CardFront;
  face: ReactNode;
  back: ReactNode;
  speech: string;
  footnote?: ReactNode;
  answered: boolean;
  onAnswer: (result: AnswerResult) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const listening = front === "audio";
  useEffect(() => {
    if (!listening) return;
    const timer = setTimeout(() => void speak(speech), 250);
    return () => clearTimeout(timer);
  }, [listening, speech]);
  const flip = () => {
    setFlipped(true);
    if (!listening) void speak(speech);
  };
  return (
    <>
      <Instruction>{instruction}</Instruction>
      <button
        type="button"
        onClick={flip}
        disabled={flipped}
        aria-label={flipped ? undefined : "Dar la vuelta a la tarjeta"}
        className="flex min-h-80 w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-b-[6px] border-line bg-surface p-6 text-center"
      >
        {!flipped ? face : <span className="flex animate-pop flex-col items-center gap-2">{back}</span>}
        {!flipped && (
          <span className="mt-4 text-sm font-semibold text-muted">Toca para ver la respuesta</span>
        )}
      </button>
      {(flipped || listening) && (
        <div className="mt-3 flex justify-center">
          <SpeakButton text={speech} size={listening && !flipped ? "lg" : "sm"} />
        </div>
      )}
      {flipped && footnote && <div className="mt-2 text-center">{footnote}</div>}
      <Footer hidden={answered}>
        {!flipped ? (
          <Button variant="sky" size="lg" full onClick={flip}>
            Mostrar respuesta
          </Button>
        ) : (
          <>
            <Button variant="bad" size="lg" className="flex-1" onClick={() => onAnswer({ correct: false })}>
              No me la sabía
            </Button>
            <Button variant="ok" size="lg" className="flex-1" onClick={() => onAnswer({ correct: true })}>
              Me la sabía
            </Button>
          </>
        )}
      </Footer>
    </>
  );
}

/** The front of a word's flashcard (lib/exercises/types.ts, CardFront). */
function WordFace({ card }: { card: Flashcard }) {
  const { word } = card;
  switch (card.front) {
    case "es":
      return <span className="text-3xl font-bold">{word.es}</span>;
    case "hanzi":
      return <Hanzi text={word.hanzi} className="text-8xl" colored={false} />;
    case "pinyin":
      return <Pinyin text={word.pinyin} className="text-4xl font-semibold" />;
    case "audio":
      return <ListenFace what="la palabra" />;
  }
}

export function FlashcardExercise({ exercise: ex, answered, onAnswer }: ExerciseProps<Flashcard>) {
  const { word } = ex;
  return (
    <SelfGradedCard
      instruction={ex.instruction}
      front={ex.front}
      face={<WordFace card={ex} />}
      // The back: the hanzi, its pinyin and (unless the question was the Spanish) what it means.
      back={
        <>
          <Hanzi text={word.hanzi} pinyin={word.pinyin} className="text-7xl" />
          <Pinyin text={word.pinyin} className="text-2xl font-semibold" />
          {ex.front !== "es" && <span className="text-xl font-bold">{word.es}</span>}
        </>
      }
      speech={word.hanzi}
      answered={answered}
      onAnswer={onAnswer}
    />
  );
}

/** A phrase's translation, marked when it is the English one. */
export function Translation({ phrase, className }: { phrase: Phrase; className?: string }) {
  return (
    <span className={className} lang={phrase.lang}>
      {phrase.lang === "en" && <Badge className="mr-2 bg-sky-soft align-middle text-sky">EN</Badge>}
      {phrase.translation}
    </span>
  );
}

/** Where a phrase comes from, linked (the sources' licences ask for it). */
function SourceCredit({ phrase }: { phrase: Phrase }) {
  const credit = sourceCredit(phrase.source);
  if (!credit) return null;
  return (
    <a
      href={credit.href}
      target="_blank"
      rel="noopener noreferrer"
      title={credit.license}
      className="inline-flex items-center gap-1 text-xs font-semibold text-muted underline"
    >
      Fuente: {credit.label} <ExternalLink size={12} aria-hidden />
    </a>
  );
}

function PhraseFace({ card }: { card: PhraseCard }) {
  const { phrase } = card;
  switch (card.front) {
    case "es":
      return <Translation phrase={phrase} className="text-2xl font-bold" />;
    case "hanzi":
      return <Hanzi text={phrase.zh.join("")} className="text-4xl leading-relaxed" colored={false} />;
    case "pinyin":
      return <Pinyin text={phrase.pinyin} className="text-2xl font-semibold" />;
    case "audio":
      return <ListenFace what="la frase" />;
  }
}

export function PhraseCardExercise({ exercise: ex, answered, onAnswer }: ExerciseProps<PhraseCard>) {
  const { phrase } = ex;
  const text = phrase.zh.join("");
  return (
    <SelfGradedCard
      instruction={ex.instruction}
      front={ex.front}
      face={<PhraseFace card={ex} />}
      back={
        <>
          <Hanzi text={text} pinyin={phrase.pinyin} className="text-4xl leading-relaxed" />
          <Pinyin text={phrase.pinyin} className="text-lg font-semibold" />
          {ex.front !== "es" && <Translation phrase={phrase} className="text-xl font-bold" />}
        </>
      }
      speech={text}
      footnote={<SourceCredit phrase={phrase} />}
      answered={answered}
      onAnswer={onAnswer}
    />
  );
}
