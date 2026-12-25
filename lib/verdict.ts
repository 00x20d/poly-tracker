import { addDays, dayKey } from "./date";
import { ALERTNESS_MIN, alertnessOf } from "./ratings";
import {
  average,
  dayHasLog,
  entriesOnDay,
  matchEntriesToSlots,
  scheduleOn,
  slotsForDay,
  summarizeDays,
} from "./sleep";
import type { Checkin, DailySummary, Entry, ScheduleVersion } from "./types";

export const VERDICT_DAY_COUNT = 7;
/** Average minutes to fall asleep at or above this reads as slow. */
const SLOW_ONSET_MIN = 20;

export interface WeekVerdictInput {
  entries: Entry[];
  checkins: Checkin[];
  versions: ScheduleVersion[];
  now: number;
}

export interface WeekVerdict {
  /** Days with at least one real sleep entry. Skipped slots do not count. */
  sleepDays: number;
  avgSleepMin: number | null;
  alertCount: number;
  /** Check-ins with a sleepiness rating. */
  checkinCount: number;
  /** Share of rated check-ins that felt alert, 0..1. */
  alertShare: number | null;
  onsetCount: number;
  avgOnsetMin: number | null;
  weakSpot: string;
}

interface SlotMiss {
  label: string;
  missed: number;
  planned: number;
}

function missedSlots(
  days: DailySummary[],
  entries: Entry[],
  versions: ScheduleVersion[],
  now: number,
): SlotMiss[] {
  const bySlot = new Map<string, { label: string; missed: number; planned: number }>();
  for (const day of days) {
    // A day with no log is unknown, not a day of missed naps.
    if (!dayHasLog(day)) continue;
    const schedule = scheduleOn(versions, day.key);
    if (!schedule || day.key < schedule.effectiveFrom) continue;
    const slots = slotsForDay(schedule, day.key);
    const matches = matchEntriesToSlots(slots, entriesOnDay(entries, day.key));
    for (const slot of slots) {
      if (slot.end > now) continue;
      const key = `${slot.label}\u0000${slot.startMin}`;
      const entry = matches.get(slot.key)?.entry ?? null;
      const counts = bySlot.get(key) ?? { label: slot.label, missed: 0, planned: 0 };
      counts.planned += 1;
      if (!entry || entry.kind === "skipped") counts.missed += 1;
      bySlot.set(key, counts);
    }
  }
  return Array.from(bySlot.values()).sort(
    (a, b) => b.missed - a.missed || b.missed / b.planned - a.missed / a.planned,
  );
}

function verdictSentence(args: {
  hasAnyLogs: boolean;
  hasTodayLogs: boolean;
  sleepDays: number;
  avgOnsetMin: number | null;
  onsetCount: number;
  checkinCount: number;
  alertCount: number;
  alertShare: number | null;
  missedSlots: SlotMiss[];
}): string {
  const { hasAnyLogs, hasTodayLogs, sleepDays, avgOnsetMin, onsetCount, checkinCount, alertCount, alertShare } = args;
  const span = `${VERDICT_DAY_COUNT} full days`;

  if (!hasAnyLogs) {
    return hasTodayLogs
      ? `Today is still in progress. The verdict uses ${span}, so it starts tomorrow.`
      : `No sleep or check-ins in the last ${span}. Log a sleep or check in to start your verdict.`;
  }
  if (sleepDays === 0) {
    return `No sleep is logged in the last ${span}, so sleep per day is unknown.`;
  }
  if (sleepDays <= 3) {
    return `Only ${sleepDays} of ${VERDICT_DAY_COUNT} days have a sleep log, so treat this verdict as a rough guide.`;
  }
  const weakSlot = args.missedSlots.find(
    (slot) => slot.planned >= 3 && slot.missed >= 2 && slot.missed / slot.planned >= 0.5,
  );
  if (weakSlot) {
    return `“${weakSlot.label}” was missed or skipped on ${weakSlot.missed} of ${weakSlot.planned} scheduled days.`;
  }
  if (checkinCount >= 3 && alertShare !== null && alertShare < 0.5) {
    return `Alertness is the weak spot: only ${alertCount} of ${checkinCount} check-ins rated Alert or Fine.`;
  }
  if (onsetCount >= 3 && avgOnsetMin !== null && avgOnsetMin >= SLOW_ONSET_MIN) {
    return `Falling asleep is slow: ${Math.round(avgOnsetMin)} min on average.`;
  }
  if (checkinCount === 0) {
    return `No rated check-ins in the last ${span}, so alertness is unknown.`;
  }
  if (checkinCount < 3) {
    return `Only ${checkinCount} check-in${checkinCount === 1 ? "" : "s"} logged in ${span}, so alertness is a rough read.`;
  }
  if (onsetCount === 0) {
    return `No time to fall asleep logged in the last ${span}.`;
  }
  if (onsetCount < 3) {
    return `Time to fall asleep is based on only ${onsetCount} ${onsetCount === 1 ? "sleep" : "sleeps"} in ${span}.`;
  }
  return "No clear weak spot in this week's logged days.";
}

export function buildWeekVerdict({
  entries,
  checkins,
  versions,
  now,
}: WeekVerdictInput): WeekVerdict {
  const today = dayKey(now);
  const tomorrow = addDays(today, 1);
  // Today is still in progress, so the verdict counts the seven complete days before it.
  const startDay = addDays(today, -VERDICT_DAY_COUNT);
  const days = summarizeDays(entries, versions, now, startDay, VERDICT_DAY_COUNT);
  const windowEntries = entries.filter(
    (entry) => entry.startedAt >= startDay && entry.startedAt < today,
  );
  const windowCheckins = checkins.filter(
    (checkin) => checkin.at >= startDay && checkin.at < today,
  );

  // Only days with a real sleep entry count. Missing days are not zero sleep.
  const sleepDayList = days.filter((day) => day.logged > 0);
  const avgSleepMin = average(sleepDayList.map((day) => day.totalMin));

  const alertnessValues = windowCheckins
    .map((checkin) => alertnessOf(checkin.drowsiness))
    .filter((value): value is number => value !== null);
  const alertCount = alertnessValues.filter((value) => value >= ALERTNESS_MIN).length;
  const alertShare = alertnessValues.length > 0 ? alertCount / alertnessValues.length : null;

  const onsets = windowEntries
    .filter((entry) => entry.kind !== "skipped")
    .map((entry) => entry.onsetMin)
    .filter((value): value is number => value !== null);
  const avgOnsetMin = average(onsets);

  const hasTodayLogs =
    entries.some((entry) => entry.startedAt >= today && entry.startedAt < tomorrow) ||
    checkins.some((checkin) => checkin.at >= today && checkin.at < tomorrow);

  const weakSpot = verdictSentence({
    hasAnyLogs: windowEntries.length > 0 || windowCheckins.length > 0,
    hasTodayLogs,
    sleepDays: sleepDayList.length,
    avgOnsetMin,
    onsetCount: onsets.length,
    checkinCount: alertnessValues.length,
    alertCount,
    alertShare,
    missedSlots: missedSlots(days, windowEntries, versions, now),
  });

  return {
    sleepDays: sleepDayList.length,
    avgSleepMin,
    alertCount,
    checkinCount: alertnessValues.length,
    alertShare,
    onsetCount: onsets.length,
    avgOnsetMin,
    weakSpot,
  };
}
