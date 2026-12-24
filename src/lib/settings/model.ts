/**
 * User preferences: shape, defaults and validation. Pure (shared by the browser and the API,
 * which stores them with the account).
 */
import { DEFAULT_PRACTICE, sanitizePractice, type PracticeSettings } from "../exercises/config.ts";

export interface Settings {
  /** Light unless the learner picks dark (accounts from before 1.2 may say "auto": read as light). */
  theme: "light" | "dark";
  sound: boolean;
  /** Speech rate for Chinese TTS (0.5 - 1.2) */
  ttsRate: number;
  voiceURI: string | null;
  /** Show pinyin under hanzi in exercise prompts */
  showPinyin: boolean;
  /** Colour hanzi/pinyin by tone (Trainchinese-style) */
  toneColors: boolean;
  /** Drawing canvases ignore finger touches once a pencil is used */
  penOnly: boolean;
  autoplayAudio: boolean;
  /** Practising around other people: no listening or pronunciation exercises and no sound at all */
  silentMode: boolean;
  /** What the practice includes (the practice screen, /practicar). */
  practice: PracticeSettings;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "light",
  sound: true,
  ttsRate: 0.85,
  voiceURI: null,
  showPinyin: true,
  toneColors: true,
  penOnly: true,
  autoplayAudio: true,
  silentMode: false,
  practice: DEFAULT_PRACTICE,
};

/** Keeps only known, well-typed values; anything else (each on its own) falls back to its default. */
export function sanitizeSettings(raw: unknown): Settings {
  const given = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<
    Record<keyof Settings, unknown>
  >;
  const flag = (key: "sound" | "showPinyin" | "toneColors" | "penOnly" | "autoplayAudio" | "silentMode") => {
    const value = given[key];
    return typeof value === "boolean" ? value : DEFAULT_SETTINGS[key];
  };
  const { theme, ttsRate, voiceURI, practice } = given;
  return {
    // Anything but "dark" (e.g. "auto", from before 1.2) is the default, light.
    theme: theme === "dark" ? "dark" : "light",
    sound: flag("sound"),
    ttsRate:
      typeof ttsRate === "number" && ttsRate >= 0.5 && ttsRate <= 1.2 ? ttsRate : DEFAULT_SETTINGS.ttsRate,
    voiceURI: typeof voiceURI === "string" && voiceURI.length <= 300 ? voiceURI : null,
    showPinyin: flag("showPinyin"),
    toneColors: flag("toneColors"),
    penOnly: flag("penOnly"),
    autoplayAudio: flag("autoplayAudio"),
    silentMode: flag("silentMode"),
    practice: sanitizePractice(practice),
  };
}
