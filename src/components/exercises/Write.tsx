"use client";
/**
 * Writing hanzi, one character at a time:
 *  - guided: Hanzi Writer quiz over the outline, checking stroke order live;
 *  - free: drawn from memory with no evaluation (FreeDraw.tsx).
 */
import { Eye } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { hanChars } from "@/lib/text";
import { HanziQuiz, Pinyin, SpeakButton, StrokeOrder } from "../Hanzi";
import { Button } from "../UI";
import { Footer, Instruction, type ExerciseProps } from "./Common";
import { FreeDraw } from "./FreeDraw";
import { boxSize, CharDots, type Write } from "./WriteShared";

function WordHeader({ ex }: { ex: Write }) {
  return (
    <div className="mb-4 flex items-center justify-center gap-3">
      <SpeakButton text={ex.word.hanzi} size="sm" slow={false} />
      <div className="text-center">
        <Pinyin text={ex.word.pinyin} className="block text-lg font-semibold" />
        <span className="text-muted">{ex.word.es}</span>
      </div>
    </div>
  );
}

function GuidedWrite({ exercise: ex, answered, onAnswer, onSkip }: ExerciseProps<Write>) {
  const chars = hanChars(ex.word.hanzi);
  const [index, setIndex] = useState(0);
  const [demo, setDemo] = useState(false);
  const totals = useRef({ mistakes: 0, strokes: 0 });
  const [size] = useState(boxSize);

  const done = useCallback(
    (mistakes: number, strokes: number) => {
      totals.current.mistakes += mistakes;
      totals.current.strokes += strokes;
      if (index < chars.length - 1) {
        setTimeout(() => setIndex((i) => i + 1), 500);
        return;
      }
      const { mistakes: m, strokes: s } = totals.current;
      onAnswer({
        correct: m <= Math.max(2, Math.round(s * 0.2)),
        note: m === 0 ? "¡Sin un solo error de trazo!" : `${m} trazo(s) mal colocados.`,
      });
    },
    [chars.length, index, onAnswer],
  );

  return (
    <>
      <Instruction>{ex.instruction}</Instruction>
      <WordHeader ex={ex} />
      <CharDots total={chars.length} index={answered ? chars.length : index} />
      <div className="flex justify-center">
        {demo ? (
          <StrokeOrder key={`demo-${index}`} char={chars[index]} size={size} />
        ) : (
          <HanziQuiz key={index} char={chars[index]} size={size} onComplete={done} />
        )}
      </div>
      <Footer hidden={answered}>
        <Button variant="ghost" onClick={onSkip}>
          Ahora no puedo
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => setDemo((d) => !d)}>
          <Eye size={18} /> {demo ? "Volver a escribir" : "Ver orden de trazos"}
        </Button>
      </Footer>
    </>
  );
}

export function WriteExercise(props: ExerciseProps<Write>) {
  switch (props.exercise.style) {
    case "guided":
      return <GuidedWrite {...props} />;
    case "free":
      return <FreeDraw {...props} />;
  }
}
