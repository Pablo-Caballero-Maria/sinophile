/**
 * Writing hanzi by hand, one character at a time: from memory on a blank grid (from the meaning,
 * the pinyin or the sound) or over the outline of the character. When done, the drawing is
 * compared with the real character: only its shape counts, never the order of the strokes
 * (lib/drawing.ts).
 */
import { Icon } from "@/components/ui/icons";
import { useRef, useState } from "preact/hooks";
import { gradeDrawing, type DrawingGrade } from "@/lib/drawing";
import type { Exercise } from "@/lib/exercises/types";
import { useResource } from "@/lib/resource";
import { strokesOf } from "@/lib/strokes";
import { hanChars } from "@/lib/text";
import { DrawingCanvas, type DrawingCanvasHandle } from "@/components/hanzi/DrawingCanvas";
import { CharacterSvg, Pinyin, RiceGrid, SpeakButton, themeColor } from "@/components/hanzi/Hanzi";
import { Button, cn } from "@/components/ui/UI";
import { Footer, Instruction, PromptView, type ExerciseProps } from "./Common";

type Write = Extract<Exercise, { type: "write" }>;

/** Square size that fits phones and iPads. */
const boxSize = () =>
  typeof window === "undefined"
    ? 300
    : Math.round(Math.min(340, window.innerWidth - 48, window.innerHeight * 0.5));

/** Which character of the word is being written. */
function CharDots({ total, index }: { total: number; index: number }) {
  if (total < 2) return null;
  return (
    <div className="mb-3 flex justify-center gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn("h-2 w-6 rounded-full", i < index ? "bg-ok" : i === index ? "bg-sky" : "bg-line")}
        />
      ))}
    </div>
  );
}

/** The word written over its outline: its sound, pinyin and meaning. */
function WordHeader({ ex }: { ex: Write }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <SpeakButton text={ex.word.hanzi} size="sm" slow={false} />
      <div className="text-center">
        <Pinyin text={ex.word.pinyin} className="block text-lg font-semibold" />
        <span className="text-muted">{ex.word.es}</span>
      </div>
    </div>
  );
}

/** One character's correction: how well it matches, and the colours of the drawing and of the real one. */
interface Correction {
  grade: DrawingGrade;
  drawing: string[];
  character: string[];
}

export function WriteExercise({ exercise: ex, answered, onAnswer, onSkip }: ExerciseProps<Write>) {
  const chars = hanChars(ex.word.hanzi);
  const [index, setIndex] = useState(0);
  const [strokeCount, setStrokeCount] = useState(0);
  const [correction, setCorrection] = useState<Correction | null>(null);
  const passed = useRef<boolean[]>([]);
  const canvas = useRef<DrawingCanvasHandle>(null);
  const [size] = useState(boxSize);
  const { value: data, error } = useResource(strokesOf(chars[index]!));
  const outline = !ex.prompt;
  const isLast = index === chars.length - 1;

  const check = () => {
    if (!data) return;
    const grade = gradeDrawing(canvas.current?.strokes() ?? [], size, data.medians);
    setCorrection({
      grade,
      drawing: grade.drawnOk.map((ok) => themeColor(ok ? "ok" : "bad")),
      character: grade.strokeOk.map((ok) => themeColor(ok ? "fg" : "bad")),
    });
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
      {ex.prompt ? <PromptView prompt={ex.prompt} revealed={answered} /> : <WordHeader ex={ex} />}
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
            strokeColors={correction?.drawing}
            onChange={setStrokeCount}
          />
          {data && (outline || correction) && (
            <CharacterSvg data={data} className="pointer-events-none absolute inset-0 text-fg opacity-20" />
          )}
        </div>
        {data && correction && (
          <div className="flex flex-col items-center gap-2">
            <div className="relative h-36 w-36 rounded-2xl bg-surface">
              <RiceGrid />
              <CharacterSvg data={data} colors={correction.character} className="relative h-full w-full" />
            </div>
            <p
              className={cn(
                "max-w-[12rem] text-center text-sm font-semibold",
                correction.grade.passed ? "text-ok" : "text-bad",
              )}
            >
              {correction.grade.passed ? "La forma está bien" : "La forma no se parece lo suficiente"}
            </p>
            {!correction.grade.passed && !answered && (
              <Button size="sm" variant="secondary" onClick={accept}>
                Creo que estaba bien
              </Button>
            )}
          </div>
        )}
      </div>
      {error && (
        <p className="mt-4 text-center text-sm font-semibold text-bad">
          No se ha podido cargar este carácter para corregirlo.
        </p>
      )}
      <Footer hidden={answered}>
        {!correction ? (
          <>
            {/* Four buttons in a row: they need less padding to fit on a phone. */}
            <Button variant="ghost" className="whitespace-nowrap max-sm:px-1" data-press onClick={onSkip}>
              Ahora no
            </Button>
            <Button
              variant="secondary"
              className="max-sm:px-3"
              aria-label="Deshacer"
              data-press
              onClick={() => canvas.current?.undo()}
            >
              <Icon name="undo-2" size={20} />
            </Button>
            <Button
              variant="secondary"
              className="max-sm:px-3"
              aria-label="Borrar"
              data-press
              onClick={() => canvas.current?.clear()}
            >
              <Icon name="eraser" size={20} />
            </Button>
            <Button
              variant="ok"
              size="lg"
              className="flex-1 max-sm:px-1"
              disabled={strokeCount === 0 || !data}
              data-press
              onClick={check}
            >
              Comprobar
            </Button>
          </>
        ) : (
          <Button
            variant={correction.grade.passed ? "ok" : "bad"}
            size="lg"
            full
            data-press
            onClick={isLast ? finish : next}
          >
            {isLast ? "Continuar" : "Siguiente carácter"}
          </Button>
        )}
      </Footer>
    </>
  );
}
