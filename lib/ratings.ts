export interface RatingScale {
  key: string;
  label: string;
  words: [string, string, string, string, string];
  emojis: [string, string, string, string, string];
}

export const SCALES = {
  energy: {
    key: "energy",
    label: "Energy",
    words: ["Drained", "Low", "OK", "Good", "Wired"],
    emojis: ["🪫", "😕", "😐", "🙂", "⚡"],
  },
  sleepiness: {
    key: "sleepiness",
    label: "Sleepiness",
    words: ["Alert", "Fine", "OK", "Sleepy", "Drowsy"],
    emojis: ["👀", "🙂", "😐", "😴", "🥱"],
  },
  sleepQuality: {
    key: "sleepQuality",
    label: "Sleep quality",
    words: ["Restless", "Light", "OK", "Deep", "Perfect"],
    emojis: ["😖", "😕", "😐", "😌", "🤩"],
  },
  mood: {
    key: "mood",
    label: "Mood",
    words: ["Low", "Flat", "OK", "Good", "Great"],
    emojis: ["😞", "😕", "😐", "🙂", "😄"],
  },
  focus: {
    key: "focus",
    label: "Focus",
    words: ["Foggy", "Scattered", "OK", "Sharp", "Locked in"],
    emojis: ["🌫️", "😵‍💫", "😐", "🎯", "🧠"],
  },
  easeOfSleep: {
    key: "easeOfSleep",
    label: "Ease of falling asleep",
    words: ["Fought it", "Slow", "OK", "Easy", "Out cold"],
    emojis: ["😤", "😕", "😐", "😌", "😴"],
  },
} as const satisfies Record<string, RatingScale>;

export type ScaleKey = keyof typeof SCALES;

export const CHECKIN_STEPS: { key: "energy" | "drowsiness" | "mood" | "focus"; title: string; scale: RatingScale }[] = [
  { key: "energy", title: "How's your energy?", scale: SCALES.energy },
  { key: "drowsiness", title: "How sleepy are you?", scale: SCALES.sleepiness },
  { key: "mood", title: "How's your mood?", scale: SCALES.mood },
  { key: "focus", title: "How's your focus?", scale: SCALES.focus },
];

export function ratingLabel(scale: RatingScale, value: number | null): string | null {
  if (value === null || value < 1 || value > 5) return null;
  return `${scale.emojis[value - 1]} ${scale.words[value - 1]}`;
}

/** Effective alertness on the 1–5 scale: sleepiness Alert (1) gives 5; Drowsy (5) gives 1. */
export function alertnessOf(drowsiness: number | null): number | null {
  if (drowsiness === null || drowsiness < 1 || drowsiness > 5) return null;
  return 6 - drowsiness;
}

/** Alertness at or above this counts as alert: the Alert or Fine sleepiness ratings. */
export const ALERTNESS_MIN = 4;
