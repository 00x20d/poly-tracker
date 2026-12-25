import type { Entry, SleepKind } from "@/lib/types";

export interface EnergyPoint {
  id: string;
  hours: number;
  energy: number;
}

export interface CaffeinePoint {
  id: string;
  caffeineMg: number;
  onsetMin: number;
  kind: SleepKind;
}

export interface AlertnessPoint {
  id: string;
  hour: number;
  alertness: number;
}

export interface SleepDayPoint {
  day: number;
  label: string;
  coreMin: number | null;
  napMin: number | null;
  plannedMin: number | null;
  skipped: number;
  hasLog: boolean;
  coreHours: number | null;
  napHours: number | null;
  plannedHours: number | null;
  missingMark: number | null;
  skippedMark: number | null;
}

export interface CalendarRangeData {
  start: number;
  entries: Entry[];
  error: string | null;
}
