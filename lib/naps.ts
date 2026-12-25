import { formatDayMonth } from "./date";
import {
  average,
  dayHasLog,
  entriesOnDay,
  entryAsleep,
  matchEntriesToSlots,
  scheduleOn,
  slotsForDay,
} from "./sleep";
import type { DailySummary, Entry, ScheduleVersion } from "./types";

export interface NapStatsInput {
  days: DailySummary[];
  entries: Entry[];
  versions: ScheduleVersion[];
  now: number;
}

export interface NapSlotStat {
  key: string;
  label: string;
  startMin: number;
  durationMin: number;
  opportunities: number;
  slept: number;
  successRate: number | null;
  onsetCount: number;
  medianOnsetMin: number | null;
  wakeCount: number;
  avgWakeEnergy: number | null;
}

export interface NapTrendPoint {
  key: number;
  label: string;
  day: number;
  onsetMin: number | null;
  wakeEnergy: number | null;
  naps: number;
}

export interface NapStats {
  /** Completed scheduled nap slots on days with a log. */
  opportunities: number;
  /** Scheduled nap slots where a logged nap included actual sleep. */
  slept: number;
  successRate: number | null;
  napCount: number;
  onsetCount: number;
  medianOnsetMin: number | null;
  wakeCount: number;
  avgWakeEnergy: number | null;
  energyPairs: number;
  energyDelta: number | null;
  unloggedDays: number;
  hasScheduleNaps: boolean;
  slots: NapSlotStat[];
  trend: NapTrendPoint[];
}

interface SlotAccumulator {
  label: string;
  startMin: number;
  durationMin: number;
  opportunities: number;
  slept: number;
  onsets: number[];
  wakeEnergy: number[];
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

function hasSleep(entry: Entry): boolean {
  const asleep = entryAsleep(entry);
  return asleep !== null && asleep > 0;
}

function hasOnset(entry: Entry): boolean {
  return hasSleep(entry) && entry.onsetMin !== null;
}

export function buildNapStats({ days, entries, versions, now }: NapStatsInput): NapStats {
  const rangeStart = days[0]?.key ?? now;
  const rangeEnd = days.length > 0 ? days[days.length - 1].key + 86_400_000 : now;
  const napEntries = entries.filter(
    (entry) => entry.kind === "nap" && entry.startedAt >= rangeStart && entry.startedAt < rangeEnd,
  );

  const sleptNaps = napEntries.filter(hasSleep);
  const onsets = sleptNaps.filter(hasOnset).map((entry) => entry.onsetMin as number);
  const wakeValues = sleptNaps
    .map((entry) => entry.energyAfter)
    .filter((value): value is number => value !== null);
  const deltas = sleptNaps
    .filter((entry) => entry.energyBefore !== null && entry.energyAfter !== null)
    .map((entry) => (entry.energyAfter as number) - (entry.energyBefore as number));

  const slotMap = new Map<string, SlotAccumulator>();
  let opportunities = 0;
  let slept = 0;
  let unloggedDays = 0;

  for (const day of days) {
    const schedule = scheduleOn(versions, day.key);
    if (!schedule || day.key < schedule.effectiveFrom) continue;
    const napSlots = slotsForDay(schedule, day.key).filter((slot) => slot.kind === "nap");
    const completed = napSlots.filter((slot) => slot.end <= now);
    if (completed.length === 0) continue;
    if (!dayHasLog(day)) {
      unloggedDays += 1;
      continue;
    }

    const matches = matchEntriesToSlots(napSlots, entriesOnDay(entries, day.key));
    for (const slot of completed) {
      const slotKey = `${slot.label}\u0000${slot.startMin}`;
      let accumulator = slotMap.get(slotKey);
      if (!accumulator) {
        accumulator = {
          label: slot.label,
          startMin: slot.startMin,
          durationMin: slot.durationMin,
          opportunities: 0,
          slept: 0,
          onsets: [],
          wakeEnergy: [],
        };
        slotMap.set(slotKey, accumulator);
      }
      accumulator.opportunities += 1;
      opportunities += 1;

      const entry = matches.get(slot.key)?.entry ?? null;
      if (!entry || entry.kind !== "nap") continue;
      const asleep = entryAsleep(entry);
      if (asleep === null || asleep <= 0) continue;
      accumulator.slept += 1;
      slept += 1;
      if (entry.onsetMin !== null) accumulator.onsets.push(entry.onsetMin);
      if (entry.energyAfter !== null) accumulator.wakeEnergy.push(entry.energyAfter);
    }
  }

  const slots: NapSlotStat[] = Array.from(slotMap.values())
    .map((accumulator) => ({
      key: `${accumulator.label}-${accumulator.startMin}`,
      label: accumulator.label,
      startMin: accumulator.startMin,
      durationMin: accumulator.durationMin,
      opportunities: accumulator.opportunities,
      slept: accumulator.slept,
      successRate: accumulator.opportunities > 0 ? accumulator.slept / accumulator.opportunities : null,
      onsetCount: accumulator.onsets.length,
      medianOnsetMin: median(accumulator.onsets),
      wakeCount: accumulator.wakeEnergy.length,
      avgWakeEnergy: average(accumulator.wakeEnergy),
    }))
    .sort((a, b) => a.startMin - b.startMin || a.label.localeCompare(b.label));

  const trend: NapTrendPoint[] = days.map((day) => {
    const dayNaps = entriesOnDay(entries, day.key).filter((entry) => entry.kind === "nap");
    const daySlept = dayNaps.filter(hasSleep);
    const dayOnsets = daySlept.filter(hasOnset).map((entry) => entry.onsetMin as number);
    const dayWake = daySlept
      .map((entry) => entry.energyAfter)
      .filter((value): value is number => value !== null);
    return {
      key: day.key,
      label: formatDayMonth(day.key),
      day: new Date(day.key).getDate(),
      onsetMin: median(dayOnsets),
      wakeEnergy: average(dayWake),
      naps: dayNaps.length,
    };
  });

  return {
    opportunities,
    slept,
    successRate: opportunities > 0 ? slept / opportunities : null,
    napCount: napEntries.length,
    onsetCount: onsets.length,
    medianOnsetMin: median(onsets),
    wakeCount: wakeValues.length,
    avgWakeEnergy: average(wakeValues),
    energyPairs: deltas.length,
    energyDelta: average(deltas),
    unloggedDays,
    hasScheduleNaps: versions.some((version) => version.blocks.some((block) => block.kind === "nap")),
    slots,
    trend,
  };
}
