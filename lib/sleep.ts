import { dayKey, startOfWeek, addDays } from "./date";
import type { DailySummary, Entry, ScheduleBlock, ScheduleVersion, SleepSlot } from "./types";

/** Minutes actually asleep: time in bed minus onset and wake time. */
export function asleepMin(
  durationMin: number | null,
  onsetMin: number | null | undefined,
  wakeMin: number | null | undefined,
): number | null {
  if (durationMin === null) return null;
  return Math.max(0, durationMin - ((onsetMin ?? 0) + (wakeMin ?? 0)));
}

export function entryAsleep(entry: Pick<Entry, "durationMin" | "onsetMin" | "wakeMin">): number | null {
  return asleepMin(entry.durationMin, entry.onsetMin, entry.wakeMin);
}

/** True when the day has any log, including a skipped slot. */
export function dayHasLog(day: Pick<DailySummary, "logged" | "skipped">): boolean {
  return day.logged > 0 || day.skipped > 0;
}

export const planCore = (startMin: number, durationMin: number): ScheduleBlock => ({
  label: "Core",
  kind: "core",
  startMin,
  durationMin,
});

export const planNap = (index: number, startMin: number): ScheduleBlock => ({
  label: `Nap ${index}`,
  kind: "nap",
  startMin,
  durationMin: 20,
});

export function totalBlocks(blocks: ScheduleBlock[]): number {
  return blocks.reduce((sum, block) => sum + block.durationMin, 0);
}

/** Orders schedule versions by start day; for the same day, the newer save comes last. */
export function compareScheduleVersions(a: ScheduleVersion, b: ScheduleVersion): number {
  if (a.effectiveFrom !== b.effectiveFrom) return a.effectiveFrom - b.effectiveFrom;
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return 0;
}

export function scheduleOn(versions: ScheduleVersion[], dayStartMs: number): ScheduleVersion | null {
  if (!versions || versions.length === 0) return null;
  let chosen: ScheduleVersion | null = null;
  for (const version of versions) {
    if (version.effectiveFrom > dayStartMs) continue;
    if (chosen === null || compareScheduleVersions(version, chosen) >= 0) {
      chosen = version;
    }
  }
  return chosen || versions.reduce((earliest, v) => (compareScheduleVersions(v, earliest) < 0 ? v : earliest));
}

export function entriesOnDay(entries: Entry[], dayStartMs: number): Entry[] {
  return entries.filter(
    (entry) => entry.startedAt >= dayStartMs && entry.startedAt < dayStartMs + 86_400_000,
  );
}

export function slotState(
  slot: SleepSlot,
  entry: Entry | null,
  now: number,
): "upcoming" | "open" | "missed" | "done" | "skipped" {
  if (entry) return entry.kind === "skipped" ? "skipped" : "done";
  if (now >= slot.start && now <= slot.end) return "open";
  if (now > slot.end) return "missed";
  return "upcoming";
}

export function slotsForDay(schedule: ScheduleVersion | null, dayStartMs: number): SleepSlot[] {
  if (!schedule) return [];
  return schedule.blocks
    .map((block, index): SleepSlot => {
      const startMin = ((block.startMin % 1440) + 1440) % 1440;
      const start = dayStartMs + 60_000 * startMin;
      return {
        key: `slot-${index}-${start}`,
        blockIndex: index,
        label: block.label,
        kind: block.kind,
        startMin,
        start,
        end: start + 60_000 * block.durationMin,
        durationMin: block.durationMin,
      };
    })
    .sort((a, b) => a.start - b.start);
}

/** Greedy nearest match of entries to schedule slots, one-to-one. */
export function matchEntriesToSlots(slots: SleepSlot[], entries: Entry[]): Map<string, { entry: Entry; driftMin: number }> {
  const candidates: { entry: Entry; window: SleepSlot; driftMin: number; distance: number }[] = [];
  for (const entry of entries) {
    for (const slot of slots) {
      const drift = (entry.startedAt - slot.start) / 60_000;
      if (drift < -180) continue;
      if (drift > slot.durationMin + 300) continue;
      candidates.push({ entry, window: slot, driftMin: drift, distance: Math.abs(drift) });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);
  const result = new Map<string, { entry: Entry; driftMin: number }>();
  const usedEntries = new Set<string>();
  const usedSlots = new Set<string>();
  for (const candidate of candidates) {
    if (usedEntries.has(candidate.entry.id) || usedSlots.has(candidate.window.key)) continue;
    usedEntries.add(candidate.entry.id);
    usedSlots.add(candidate.window.key);
    result.set(candidate.window.key, {
      entry: candidate.entry,
      driftMin: Math.round(candidate.driftMin),
    });
  }
  return result;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function addLocalDays(value: number, days: number): number {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

export function summarizeDays(
  entries: Entry[],
  versions: ScheduleVersion[],
  now: number,
  startDayMs: number,
  count: number,
): DailySummary[] {
  const byDay = new Map<number, Entry[]>();
  for (const entry of entries) {
    const key = dayKey(entry.startedAt);
    const list = byDay.get(key);
    if (list) list.push(entry);
    else byDay.set(key, [entry]);
  }

  const days: DailySummary[] = [];
  for (let index = 0; index < count; index += 1) {
    const key = addLocalDays(startDayMs, index);
    const dayEntries = byDay.get(key) ?? [];
    const totalAsleep = (items: Entry[]) => items.reduce((sum, entry) => sum + (entryAsleep(entry) ?? 0), 0);
    const schedule = scheduleOn(versions, key);
    const plannedMin = (schedule?.blocks ?? []).reduce((sum, block) => sum + block.durationMin, 0);
    const coreMin = totalAsleep(dayEntries.filter((entry) => entry.kind === "core"));
    const napMin = totalAsleep(dayEntries.filter((entry) => entry.kind === "nap"));
    const tibMin = dayEntries.reduce((sum, entry) => sum + (entry.durationMin ?? 0), 0);
    const totalMin = coreMin + napMin;

    let plannedSlots = 0;
    let keptSlots = 0;
    if (schedule) {
      const slots = slotsForDay(schedule, key);
      const matches = matchEntriesToSlots(slots, entriesOnDay(entries, key));
      for (const slot of slots) {
        const match = matches.get(slot.key) ?? null;
        if (!match && now < slot.end) continue;
        plannedSlots += 1;
        if (match && match.entry.kind !== "skipped") keptSlots += 1;
      }
    }

    days.push({
      key,
      coreMin,
      napMin,
      totalMin,
      tibMin,
      efficiency: tibMin > 0 ? Math.min(1, totalMin / tibMin) : null,
      plannedMin,
      plannedSlots,
      keptSlots,
      logged: dayEntries.filter((entry) => entry.kind !== "skipped").length,
      skipped: dayEntries.filter((entry) => entry.kind === "skipped").length,
      avgEnergyAfter: average(dayEntries.map((entry) => entry.energyAfter).filter((value): value is number => value !== null)),
      avgQuality: average(dayEntries.map((entry) => entry.quality).filter((value): value is number => value !== null)),
    });
  }
  return days;
}

/** The current "sleep week": Monday through Sunday containing `now`. */
export function historyWeekRange(value: number): { start: number; end: number } {
  const start = startOfWeek(value);
  return { start, end: addDays(start, 7) };
}
