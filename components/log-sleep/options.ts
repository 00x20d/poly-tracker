import type { SleepKind } from "@/lib/types";

export const HOUR_VALUES = Array.from({ length: 24 }, (_, index) => index);
export const MINUTE_VALUES = Array.from({ length: 60 }, (_, index) => index);

export const SLEEP_TYPES: { value: SleepKind; label: string }[] = [
  { value: "core", label: "Core sleep" },
  { value: "nap", label: "Nap" },
  { value: "skipped", label: "Skipped" },
];

export const STEPS = [
  { key: "window", title: "When was it?" },
  { key: "sleep", title: "How did the sleep go?" },
  { key: "feel", title: "How do you feel?" },
  { key: "more", title: "Anything else?" },
] as const;

export interface MinuteOption {
  value: string;
  label: string;
  minutes: number | null;
}

export const FALL_ASLEEP_OPTIONS: MinuteOption[] = [
  { value: "fast", label: "Fast", minutes: 5 },
  { value: "while", label: "A while", minutes: 15 },
  { value: "ages", label: "Ages", minutes: 30 },
  { value: "none", label: "No sleep", minutes: null },
];

export const WAKE_OPTIONS: MinuteOption[] = [
  { value: "none", label: "None", minutes: 0 },
  { value: "once", label: "Once", minutes: 5 },
  { value: "twice", label: "Twice", minutes: 12 },
  { value: "three", label: "3+", minutes: 20 },
];

export function nearestBucket(options: MinuteOption[], minutes: number | null): string | null {
  if (minutes === null) return null;
  let best: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const option of options) {
    if (option.minutes === null) continue;
    const distance = Math.abs(option.minutes - minutes);
    if (distance < bestDistance) {
      best = option.value;
      bestDistance = distance;
    }
  }
  return best;
}

export function parseMinutesText(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}
