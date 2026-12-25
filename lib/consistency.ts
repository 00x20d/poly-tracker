import { collectAlertnessSamples } from "./alertness";
import { dayKey, minutesOfDay } from "./date";
import { ALERTNESS_MIN } from "./ratings";
import { average } from "./sleep";
import type { Checkin, DailySummary, Entry, ScheduleVersion } from "./types";

/** Minimum starts in one planned-start group before a usual time is set. */
export const CONSISTENCY_MIN_STARTS = 3;
/** Minimum rated days in a group before an alertness share is shown. */
export const CONSISTENCY_MIN_DAYS = 3;
/** Starts within this many minutes of the usual time count as steady. */
export const CONSISTENCY_STEADY_MIN = 30;

const DAY_MINUTES = 1440;
const DAY_MS = 86_400_000;

export interface ConsistencyKindStats {
  /** Non-skipped starts of this kind in the selected range. */
  count: number;
  /** Mean gap in minutes from the usual start for the nearest planned start, or null. */
  spreadMin: number | null;
}

export interface ConsistencyAlertnessStats {
  /** Rated days in this group. */
  days: number;
  /** Mean daily share of ratings rated Alert or Fine (0..1), or null with too few days. */
  alertShare: number | null;
}

export interface TimingConsistency {
  core: ConsistencyKindStats;
  nap: ConsistencyKindStats;
  steady: ConsistencyAlertnessStats;
  irregular: ConsistencyAlertnessStats;
}

export interface TimingConsistencyInput {
  days: DailySummary[];
  entries: Entry[];
  checkins: Checkin[];
  versions: ScheduleVersion[];
  now: number;
}

interface StartPoint {
  id: string;
  day: number;
  /** Local time of day, in minutes. */
  minute: number;
}

function circularGap(a: number, b: number): number {
  const diff = Math.abs(a - b) % DAY_MINUTES;
  return Math.min(diff, DAY_MINUTES - diff);
}

/** A data point that minimises the sum of circular gaps. Stable around midnight and with outliers. */
function circularMedian(values: number[]): number {
  let best = values[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const candidate of values) {
    let score = 0;
    for (const value of values) score += circularGap(candidate, value);
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

/** Clock minutes of every planned start of this kind across saved schedule versions. */
function plannedAnchors(versions: ScheduleVersion[], kind: "core" | "nap"): number[] {
  const anchors = new Set<number>();
  for (const version of versions) {
    for (const block of version.blocks) {
      if (block.kind !== kind) continue;
      anchors.add(((Math.round(block.startMin) % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES);
    }
  }
  return Array.from(anchors).sort((a, b) => a - b);
}

/** Nearest planned start to a clock time. Null means no planned starts of this kind exist. */
function nearestAnchor(minute: number, anchors: number[]): number | null {
  if (anchors.length === 0) return null;
  let best = anchors[0];
  let bestGap = circularGap(minute, best);
  for (let index = 1; index < anchors.length; index += 1) {
    const gap = circularGap(minute, anchors[index]);
    if (gap < bestGap) {
      best = anchors[index];
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Groups starts by the nearest planned clock time, then finds the usual actual start per group.
 * Without planned starts, all starts of a kind form one fallback group.
 */
function classifyKind(points: StartPoint[], anchors: number[]) {
  const groups = new Map<string, StartPoint[]>();
  for (const point of points) {
    const anchor = nearestAnchor(point.minute, anchors);
    const key = anchor === null ? "all" : String(anchor);
    const group = groups.get(key);
    if (group) group.push(point);
    else groups.set(key, [point]);
  }

  const steadyById = new Map<string, boolean>();
  const deviations: number[] = [];
  for (const group of groups.values()) {
    // A group this small has no stable usual time. Leave its starts out instead of calling them steady.
    if (group.length < CONSISTENCY_MIN_STARTS) continue;
    const usual = circularMedian(group.map((point) => point.minute));
    for (const point of group) {
      const deviation = circularGap(point.minute, usual);
      deviations.push(deviation);
      steadyById.set(point.id, deviation <= CONSISTENCY_STEADY_MIN);
    }
  }

  return {
    spreadMin: deviations.length > 0 ? average(deviations) : null,
    steadyById,
  };
}

export function buildTimingConsistency({
  days,
  entries,
  checkins,
  versions,
  now,
}: TimingConsistencyInput): TimingConsistency {
  const rangeStart = days[0]?.key ?? now;
  const dayAfterEnd = days.length > 0 ? days[days.length - 1].key + DAY_MS : now;
  const windowEntries = entries.filter(
    (entry) =>
      entry.kind !== "skipped" && entry.startedAt >= rangeStart && entry.startedAt < dayAfterEnd,
  );

  const pointsFor = (kind: "core" | "nap"): StartPoint[] =>
    windowEntries
      .filter((entry) => entry.kind === kind)
      .map((entry) => ({
        id: entry.id,
        day: dayKey(entry.startedAt),
        minute: minutesOfDay(entry.startedAt),
      }));

  const corePoints = pointsFor("core");
  const napPoints = pointsFor("nap");
  const core = classifyKind(corePoints, plannedAnchors(versions, "core"));
  const nap = classifyKind(napPoints, plannedAnchors(versions, "nap"));

  const steadyById = new Map(core.steadyById);
  for (const [id, steady] of nap.steadyById) steadyById.set(id, steady);

  // Classified starts per day. A day is irregular when any classified start is off its usual time.
  const flagsByDay = new Map<number, boolean[]>();
  for (const point of [...corePoints, ...napPoints]) {
    const steady = steadyById.get(point.id);
    if (steady === undefined) continue;
    const flags = flagsByDay.get(point.day);
    if (flags) flags.push(steady);
    else flagsByDay.set(point.day, [steady]);
  }

  const samples = collectAlertnessSamples(entries, checkins).filter(
    (sample) => sample.at >= rangeStart && sample.at <= now,
  );
  const samplesByDay = new Map<number, number[]>();
  for (const sample of samples) {
    const key = dayKey(sample.at);
    const values = samplesByDay.get(key);
    if (values) values.push(sample.alertness);
    else samplesByDay.set(key, [sample.alertness]);
  }

  const steadyShares: number[] = [];
  const irregularShares: number[] = [];
  for (const [key, values] of samplesByDay) {
    const flags = flagsByDay.get(key);
    if (!flags || flags.length === 0) continue;
    const alertShare = values.filter((value) => value >= ALERTNESS_MIN).length / values.length;
    if (flags.every(Boolean)) steadyShares.push(alertShare);
    else irregularShares.push(alertShare);
  }

  const alertStats = (shares: number[]): ConsistencyAlertnessStats => ({
    days: shares.length,
    alertShare: shares.length >= CONSISTENCY_MIN_DAYS ? average(shares) : null,
  });

  return {
    core: { count: corePoints.length, spreadMin: core.spreadMin },
    nap: { count: napPoints.length, spreadMin: nap.spreadMin },
    steady: alertStats(steadyShares),
    irregular: alertStats(irregularShares),
  };
}
