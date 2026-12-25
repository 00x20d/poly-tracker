import { dayKey } from "./date";
import {
  dayHasLog,
  entriesOnDay,
  matchEntriesToSlots,
  scheduleOn,
  slotsForDay,
} from "./sleep";
import type { DailySummary, Entry, ScheduleVersion } from "./types";

export interface PlanVarianceInput {
  days: DailySummary[];
  entries: Entry[];
  versions: ScheduleVersion[];
  now: number;
}

export interface PlanVariance {
  /** True when at least one saved schedule has blocks. */
  hasSchedule: boolean;
  /** Days with at least one completed planned block that has a log. */
  loggedDays: number;
  /** Days with a shortfall on a logged or skipped planned block. */
  shortDays: number;
  /** Completed planned blocks with a sleep or skip log. */
  plannedSlots: number;
  /** Planned time in bed for those blocks. */
  plannedMin: number;
  /** Logged time in bed inside those blocks, up to each block length. */
  inBedMin: number;
  /** Planned time in bed not covered by a sleep in those blocks. */
  shortMin: number;
  /** Time in bed outside plan: unmatched sleeps plus time past a block. */
  extraMin: number;
  /** Unmatched, non-skipped sleeps logged outside the plan. */
  extraSleepCount: number;
  /** Planned blocks slept longer than their planned length. */
  longSlotCount: number;
  /** Skipped blocks, counted as no sleep. */
  skippedSlots: number;
  /** Complete days before today with scheduled blocks and no log. */
  unloggedDays: number;
  /** Completed planned blocks on logged days that have no log. */
  unloggedSlots: number;
}

/**
 * Plan vs actual on time in bed.
 * - Only completed planned blocks with a log are compared.
 * - Unlogged blocks and days are missing, not zero or short.
 * - Sleep beyond a block, or outside every block, is extra and separate.
 * - Skipped blocks are a log of no sleep, so they count as a full shortfall.
 */
export function buildPlanVariance({ days, entries, versions, now }: PlanVarianceInput): PlanVariance {
  const today = dayKey(now);
  let loggedDays = 0;
  let shortDays = 0;
  let plannedSlots = 0;
  let plannedMin = 0;
  let inBedMin = 0;
  let shortMin = 0;
  let extraMin = 0;
  let extraSleepCount = 0;
  let longSlotCount = 0;
  let skippedSlots = 0;
  let unloggedDays = 0;
  let unloggedSlots = 0;

  for (const day of days) {
    const schedule = scheduleOn(versions, day.key);
    if (!schedule || day.key < schedule.effectiveFrom) continue;
    const slots = slotsForDay(schedule, day.key);
    const completed = slots.filter((slot) => slot.end <= now);
    if (completed.length === 0) continue;

    if (!dayHasLog(day)) {
      // Today is still in progress. Only complete days count as missing.
      if (day.key < today) unloggedDays += 1;
      continue;
    }

    const dayEntries = entriesOnDay(entries, day.key);
    const matches = matchEntriesToSlots(slots, dayEntries);
    const matchedEntryIds = new Set(Array.from(matches.values(), (match) => match.entry.id));
    let dayCounted = 0;
    let dayShort = 0;

    for (const slot of completed) {
      const entry = matches.get(slot.key)?.entry;
      if (!entry) {
        // No log for this block. Leave it out of the math.
        unloggedSlots += 1;
        continue;
      }
      dayCounted += 1;
      plannedSlots += 1;
      plannedMin += slot.durationMin;
      if (entry.kind === "skipped") {
        skippedSlots += 1;
        dayShort += slot.durationMin;
        continue;
      }
      const inBed = entry.durationMin ?? 0;
      const credited = Math.min(inBed, slot.durationMin);
      const over = Math.max(0, inBed - slot.durationMin);
      inBedMin += credited;
      dayShort += slot.durationMin - credited;
      if (over > 0) {
        extraMin += over;
        longSlotCount += 1;
      }
    }

    for (const entry of dayEntries) {
      if (entry.kind === "skipped" || matchedEntryIds.has(entry.id)) continue;
      const inBed = entry.durationMin ?? 0;
      if (inBed <= 0) continue;
      // Entries matched to a block that is not complete yet are not extra.
      extraMin += inBed;
      extraSleepCount += 1;
    }

    if (dayCounted > 0) {
      loggedDays += 1;
      shortMin += dayShort;
      if (dayShort > 0) shortDays += 1;
    }
  }

  return {
    hasSchedule: versions.some((version) => version.blocks.length > 0),
    loggedDays,
    shortDays,
    plannedSlots,
    plannedMin,
    inBedMin,
    shortMin,
    extraMin,
    extraSleepCount,
    longSlotCount,
    skippedSlots,
    unloggedDays,
    unloggedSlots,
  };
}
