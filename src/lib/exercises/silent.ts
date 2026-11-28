/**
 * Silent mode, for practising around other people: exercises that need sound,
 * either to hear it (listening) or to make it (pronunciation), are left out.
 * The app's own audio is muted in lib/speech.ts and lib/sound.ts.
 */
import type { Skill } from "../types";
import type { Exercise } from "./types";

const NOISY_SKILLS: readonly Skill[] = ["listening", "speaking"];

export const isNoisyExercise = (exercise: Exercise): boolean => NOISY_SKILLS.includes(exercise.skill);
