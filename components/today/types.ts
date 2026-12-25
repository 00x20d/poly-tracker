import type { Entry, SleepSlot } from "@/lib/types";

export type SlotStatus = "upcoming" | "open" | "done" | "missed" | "skipped";

export interface SlotView extends SleepSlot {
  state: SlotStatus;
  entry: Entry | null;
  driftMin: number | null;
  carried: boolean;
}

export interface DayView {
  slots: SlotView[];
  extras: Entry[];
  entries: Entry[];
  dayStartMs: number;
}

export interface SleepPrefill {
  kind: "core" | "nap" | "skipped";
  start: number;
  end?: number | null;
}
