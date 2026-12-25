import { formatDayMonth } from "@/lib/date";
import { alertnessOf } from "@/lib/ratings";
import { dayHasLog, entryAsleep } from "@/lib/sleep";
import type { Checkin, DailySummary, Entry } from "@/lib/types";
import type { AlertnessPoint, CaffeinePoint, EnergyPoint, SleepDayPoint } from "./types";

function toHours(minutes: number | null): number | null {
  return minutes === null ? null : Math.round((minutes / 60) * 10) / 10;
}

export function buildSleepDayPoints(days: DailySummary[]): SleepDayPoint[] {
  return days.map((day) => {
    const hasSleep = day.logged > 0;
    const hasLog = dayHasLog(day);
    const skippedOnly = !hasSleep && day.skipped > 0;
    const plannedMin = day.plannedMin > 0 ? day.plannedMin : null;
    return {
      day: new Date(day.key).getDate(),
      label: formatDayMonth(day.key),
      coreMin: hasSleep ? day.coreMin : null,
      napMin: hasSleep ? day.napMin : null,
      plannedMin,
      skipped: day.skipped,
      hasLog,
      coreHours: hasSleep ? toHours(day.coreMin) : null,
      napHours: hasSleep ? toHours(day.napMin) : null,
      plannedHours: toHours(plannedMin),
      missingMark: hasLog ? null : 0,
      skippedMark: skippedOnly ? 0 : null,
    };
  });
}

// Energy after sleep uses every rated sleep, not only the selected window.
export function buildEnergyPoints(entries: Entry[]): { core: EnergyPoint[]; nap: EnergyPoint[] } {
  const energy: { core: EnergyPoint[]; nap: EnergyPoint[] } = { core: [], nap: [] };
  for (const entry of entries) {
    if (entry.kind === "skipped") continue;
    const asleep = entryAsleep(entry);
    if (asleep === null || entry.energyAfter === null) continue;
    const point: EnergyPoint = {
      id: entry.id,
      hours: Math.round((asleep / 60) * 10) / 10,
      energy: entry.energyAfter,
    };
    if (entry.kind === "core") energy.core.push(point);
    else energy.nap.push(point);
  }
  return energy;
}

export function buildCaffeinePoints(entries: Entry[]): { core: CaffeinePoint[]; nap: CaffeinePoint[] } {
  const caffeine: { core: CaffeinePoint[]; nap: CaffeinePoint[] } = { core: [], nap: [] };
  for (const entry of entries) {
    if (entry.kind === "skipped" || entry.caffeineMg === null || entry.onsetMin === null) continue;
    const point: CaffeinePoint = {
      id: entry.id,
      caffeineMg: entry.caffeineMg,
      onsetMin: entry.onsetMin,
      kind: entry.kind,
    };
    if (entry.kind === "core") caffeine.core.push(point);
    else caffeine.nap.push(point);
  }
  return caffeine;
}

export function buildAlertnessPoints(checkins: Checkin[], windowStart: number): AlertnessPoint[] {
  return checkins
    .filter((checkin) => checkin.at >= windowStart)
    .flatMap((checkin) => {
      const value = alertnessOf(checkin.drowsiness);
      if (value === null) return [];
      const date = new Date(checkin.at);
      return [
        {
          id: checkin.id,
          hour: Math.round((date.getHours() + date.getMinutes() / 60) * 10) / 10,
          alertness: value,
        },
      ];
    });
}
