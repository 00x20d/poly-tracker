import { formatDuration } from "@/lib/date";
import { SCALES, ratingLabel } from "@/lib/ratings";
import { entryAsleep } from "@/lib/sleep";
import type { Entry, SleepKind } from "@/lib/types";

export const KIND_LABEL: Record<SleepKind, string> = {
  core: "Core",
  nap: "Nap",
  skipped: "Skipped",
};

export const KIND_DOT: Record<SleepKind, string> = {
  core: "bg-core",
  nap: "bg-nap",
  skipped: "bg-skipped",
};

export function entryDetail(entry: Entry): string {
  const parts: string[] = [];
  const asleep = entryAsleep(entry);

  if (entry.kind !== "skipped" && asleep === 0) {
    parts.push("didn't sleep");
  } else if (asleep !== null && entry.durationMin !== null && asleep !== entry.durationMin) {
    const percent =
      entry.durationMin <= 0 ? null : Math.min(1, asleep / entry.durationMin);
    parts.push(
      `asleep ${formatDuration(asleep)}${percent === null ? "" : ` (${Math.round(percent * 100)}%)`}`,
    );
  }

  const quality = ratingLabel(SCALES.sleepQuality, entry.quality);
  if (quality) parts.push(quality);
  const energy = ratingLabel(SCALES.energy, entry.energyAfter);
  if (energy) parts.push(energy);
  const sleepyBefore = ratingLabel(SCALES.sleepiness, entry.sleepinessBefore ?? null);
  if (sleepyBefore) parts.push(`before sleep: ${sleepyBefore}`);
  const ease = ratingLabel(SCALES.easeOfSleep, entry.easeOfSleep);
  if (ease) parts.push(ease);
  if (entry.caffeineMg !== null) parts.push(`${entry.caffeineMg}mg caffeine`);
  if (entry.notes) parts.push(entry.notes);

  return parts.join(" · ");
}

export function hasOverlap(entries: Entry[]): boolean {
  const sleeps = entries
    .filter((entry) => entry.kind !== "skipped" && entry.endedAt !== null)
    .sort((a, b) => a.startedAt - b.startedAt);
  for (let index = 1; index < sleeps.length; index += 1) {
    const previousEnd = sleeps[index - 1].endedAt;
    if (previousEnd !== null && sleeps[index].startedAt < previousEnd) return true;
  }
  return false;
}
