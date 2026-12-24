/** Short synthesised UI sounds (Web Audio, no audio files). */
import { settingsStore } from "./settings/store";

type SoundName = "correct" | "wrong" | "tap";

const NOTES: Record<SoundName, [frequency: number, start: number, duration: number][]> = {
  correct: [
    [660, 0, 0.12],
    [880, 0.1, 0.18],
  ],
  wrong: [
    [220, 0, 0.18],
    [180, 0.12, 0.22],
  ],
  tap: [[520, 0, 0.05]],
};

let ctx: AudioContext | null = null;

/**
 * Opens the sound output, which takes a while, at the first touch (browsers don't allow it before)
 * instead of at the first answer.
 */
export function warmUpSound(): void {
  const events = ["pointerup", "keydown"] as const;
  const open = () => {
    for (const event of events) document.removeEventListener(event, open);
    const { sound, silentMode } = settingsStore.get();
    if (!sound || silentMode) return;
    try {
      ctx ??= new AudioContext({ latencyHint: "interactive" });
      ctx.resume().catch(() => {});
    } catch {
      /* audio not available */
    }
  };
  for (const event of events) document.addEventListener(event, open);
}

export function playSound(name: SoundName) {
  const { sound, silentMode } = settingsStore.get();
  if (typeof window === "undefined" || !sound || silentMode) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    for (const [freq, start, duration] of NOTES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = name === "wrong" ? "sawtooth" : "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(name === "wrong" ? 0.06 : 0.18, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.05);
    }
  } catch {
    /* audio not available */
  }
}
