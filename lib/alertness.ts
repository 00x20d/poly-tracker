import { formatMinutes } from "./date";
import { alertnessOf } from "./ratings";
import type { Checkin, Entry, ScheduleBlock, ScheduleVersion } from "./types";

export interface AlertnessSample {
  /** Clock time of the rating: sleep start time, or check-in time. */
  at: number;
  /** Alertness on the 1..5 scale (sleepiness inverted). */
  alertness: number;
}

export interface AlertnessHour {
  /** Hour of day, 0..23, at the start of the bin. */
  hour: number;
  /** Plot position: the center of the hour bin. */
  x: number;
  /** Mean alertness (1..5) for rated sleeps and check-ins in this hour, or null. */
  avg: number | null;
  count: number;
}

export interface AlertnessBlock {
  key: string;
  label: string;
  kind: ScheduleBlock["kind"];
  timeLabel: string;
}

export interface AlertnessBand {
  key: string;
  label: string;
  kind: ScheduleBlock["kind"];
  timeLabel: string;
  /** Minutes on the 0..1440 hour-of-day axis. */
  startMin: number;
  endMin: number;
  startHour: number;
  endHour: number;
}

export interface ScheduleOverlay {
  blocks: AlertnessBlock[];
  bands: AlertnessBand[];
}

const MINUTES_PER_DAY = 1440;
const HOURS_PER_DAY = 24;

/**
 * Alertness ratings from sleep logs and legacy check-ins.
 * A sleep counts at its start time; skipped slots do not count.
 */
export function collectAlertnessSamples(entries: Entry[], checkins: Checkin[]): AlertnessSample[] {
  const samples: AlertnessSample[] = [];
  for (const entry of entries) {
    if (entry.kind === "skipped") continue;
    const value = alertnessOf(entry.sleepinessBefore ?? null);
    if (value !== null) samples.push({ at: entry.startedAt, alertness: value });
  }
  for (const checkin of checkins) {
    const value = alertnessOf(checkin.drowsiness);
    if (value !== null) samples.push({ at: checkin.at, alertness: value });
  }
  return samples;
}

/** Average alertness per hour of day for rated sleeps and check-ins inside the window. */
export function buildAlertnessHours(
  entries: Entry[],
  checkins: Checkin[],
  windowStart: number,
  windowEnd: number = Number.POSITIVE_INFINITY,
): AlertnessHour[] {
  const sums = new Array<number>(HOURS_PER_DAY).fill(0);
  const counts = new Array<number>(HOURS_PER_DAY).fill(0);
  for (const sample of collectAlertnessSamples(entries, checkins)) {
    if (sample.at < windowStart || sample.at > windowEnd) continue;
    const hour = new Date(sample.at).getHours();
    sums[hour] += sample.alertness;
    counts[hour] += 1;
  }
  return Array.from({ length: HOURS_PER_DAY }, (_, hour) => ({
    hour,
    x: hour + 0.5,
    avg: counts[hour] > 0 ? Math.round((sums[hour] / counts[hour]) * 100) / 100 : null,
    count: counts[hour],
  }));
}

/**
 * Turns schedule blocks into bands on the 0..24 hour-of-day axis.
 * A block that crosses midnight is split into evening and morning bands.
 */
export function buildScheduleOverlay(schedule: ScheduleVersion | null): ScheduleOverlay {
  if (!schedule) return { blocks: [], bands: [] };
  const blocks: AlertnessBlock[] = [];
  const bands: AlertnessBand[] = [];

  schedule.blocks.forEach((block, blockIndex) => {
    const duration = Math.round(block.durationMin);
    if (!Number.isFinite(duration) || duration <= 0) return;
    const start =
      ((Math.round(block.startMin) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    const blockKey = `block-${blockIndex}`;
    const timeLabel = `${formatMinutes(start)}–${formatMinutes(start + Math.min(duration, MINUTES_PER_DAY))}`;
    blocks.push({ key: blockKey, label: block.label, kind: block.kind, timeLabel });

    const addBand = (from: number, to: number, part: number) => {
      bands.push({
        key: `${blockKey}-${part}`,
        label: block.label,
        kind: block.kind,
        timeLabel,
        startMin: from,
        endMin: to,
        startHour: from / 60,
        endHour: to / 60,
      });
    };

    if (duration >= MINUTES_PER_DAY) {
      addBand(0, MINUTES_PER_DAY, 0);
      return;
    }
    const end = start + duration;
    if (end <= MINUTES_PER_DAY) {
      addBand(start, end, 0);
    } else {
      addBand(start, MINUTES_PER_DAY, 0);
      addBand(0, end - MINUTES_PER_DAY, 1);
    }
  });

  bands.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  return { blocks, bands };
}

/** Schedule bands that overlap the hour [hour*60, hour*60 + 60). */
export function bandsOverlappingHour(bands: AlertnessBand[], hour: number): AlertnessBand[] {
  const from = hour * 60;
  const to = from + 60;
  return bands.filter((band) => band.startMin < to && band.endMin > from);
}
