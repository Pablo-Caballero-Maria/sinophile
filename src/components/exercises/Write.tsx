"use client";
/**
 * Writing hanzi, one character at a time:
 *  - guided: Hanzi Writer quiz over the outline, checking stroke order live;
 *  - graded: written from memory on a blank grid (from the meaning, the pinyin or the sound); when
 *    done, the drawing is corrected against the reference strokes and the real character and its
 *    stroke order are shown;
 *  - free: drawn from memory with no correction (FreeDraw.tsx).
 */
import { Eraser, Eye, Undo2 } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { gradeDrawing, type DrawingGrade } from "@/lib/drawing";
import { loadStrokes, type StrokeData } from "@/lib/strokes";
import { hanChars } from "@/lib/text";
import { DrawingCanvas, type DrawingCanvasHandle } from "@/components/hanzi/DrawingCanvas";
import {
  CharacterSvg,
  HanziQuiz,
  Pinyin,
  SpeakButton,
  StrokeOrder,
  themeColor,
} from "@/components/hanzi/Hanzi";
import { Button, cn } from "@/components/ui/UI";
import { Footer, Instruction, PromptView, type ExerciseProps } from "./Common";
import { FreeDraw } from "./FreeDraw";
import { boxSize, CharDots, type Write } from "./WriteShared";

/** The word being traced: its sound, pinyin and meaning. */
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

/** One character's correction: the drawing, the strokes it got right, the real character. */
interface Correction {
  grade: DrawingGrade;
  data: StrokeData;
  colors: string[];
}

function GradedWrite({ exercise: ex, answered, onAnswer, onSkip }: ExerciseProps<Write>) {
  const chars = hanChars(ex.word.hanzi);
  const [index, setIndex] = useState(0);
  const [strokeCount, setStrokeCount] = useState(0);
  const [correction, setCorrection] = useState<Correction | null>(null);
  const passed = useRef<boolean[]>([]);
  const canvas = useRef<DrawingCanvasHandle>(null);
  const [size] = useState(boxSize);
  const isLast = index === chars.length - 1;

  const check = async () => {
    const data = await loadStrokes(chars[index]);
    const drawn = canvas.current?.strokes() ?? [];
    const grade = gradeDrawing(drawn, size, data.medians);
    const colors = drawn.map((_, i) => themeColor(grade.strokeOk[i] ? "ok" : "bad"));
    setCorrection({ grade, data, colors });
    passed.current[index] = grade.passed; // sent from the footer, so "Creo que estaba bien" can change it first
  };

  const finish = () => {
    const ok = passed.current.filter(Boolean).length;
    onAnswer({
      correct: ok === chars.length,
      solution: ex.word.hanzi,
      note: chars.length > 1 ? `${ok}/${chars.length} caracteres bien escritos.` : undefined,
    });
  };

  const accept = () => {
    passed.current[index] = true;
    setCorrection((c) => c && { ...c, grade: { ...c.grade, passed: true } });
  };

  const next = () => {
    setIndex((i) => i + 1);
    setCorrection(null);
    setStrokeCount(0);
  };

  return (
    <>
      <Instruction>{ex.instruction}</Instruction>
      {ex.prompt && <PromptView prompt={ex.prompt} revealed={answered} />}
      <div className="mt-4">
        <CharDots total={chars.length} index={index} />
      </div>
      <div className="flex flex-wrap items-start justify-center gap-4">
        <div className="relative">
          <DrawingCanvas
            key={index}
            ref={canvas}
            size={size}
            disabled={!!correction}
            strokeColors={correction?.colors}
            onChange={setStrokeCount}
          />
          {correction && (
            <CharacterSvg
              data={correction.data}
              className="pointer-events-none absolute inset-0 animate-fade-in text-fg opacity-20"
            />
          )}
        </div>
        {correction && (
          <div className="flex animate-fade-in flex-col items-center gap-2">
            <StrokeOrder char={chars[index]} size={Math.min(160, size / 2)} />
            <p
              className={cn(
                "max-w-[12rem] text-center text-sm font-semibold",
                correction.grade.passed ? "text-ok" : "text-bad",
              )}
            >
              {correction.grade.strokeOk.filter(Boolean).length}/{correction.grade.expected} trazos correctos
              {correction.grade.drawn !== correction.grade.expected &&
                ` (dibujaste ${correction.grade.drawn})`}
            </p>
            {!correction.grade.passed && !answered && (
              <Button size="sm" variant="secondary" onClick={accept}>
                Creo que estaba bien
              </Button>
            )}
          </div>
        )}
      </div>
      <Footer hidden={answered}>
        {!correction ? (
          <>
            <Button variant="ghost" onClick={onSkip}>
              Ahora no
            </Button>
            <Button variant="secondary" aria-label="Deshacer" onClick={() => canvas.current?.undo()}>
              <Undo2 size={20} />
            </Button>
            <Button variant="secondary" aria-label="Borrar" onClick={() => canvas.current?.clear()}>
              <Eraser size={20} />
            </Button>
            <Button
              variant="ok"
              size="lg"
              className="flex-1"
              disabled={strokeCount === 0}
              onClick={() => void check()}
            >
              Comprobar
            </Button>
          </>
        ) : (
          <Button
            variant={correction.grade.passed ? "ok" : "bad"}
            size="lg"
            full
            onClick={isLast ? finish : next}
          >
            {isLast ? "Continuar" : "Siguiente carácter"}
          </Button>
        )}
      </Footer>
    </>
  );
}

export function WriteExercise(props: ExerciseProps<Write>) {
  switch (props.exercise.style) {
    case "guided":
      return <GuidedWrite {...props} />;
    case "graded":
      return <GradedWrite {...props} />;
    case "free":
      return <FreeDraw {...props} />;
  }
}
