import type { Entry } from "@/lib/types";
import type { SlotStatus } from "./types";

export const SLEEPING_KEY = "intervals.sleepingSince";
export const AS_PLANNED_WINDOW_MS = 3 * 60 * 60 * 1000;
export const LONG_TIMER_MS = 10 * 60 * 60 * 1000;

export const KIND_LABEL: Record<Entry["kind"], string> = {
  core: "Core",
  nap: "Nap",
  skipped: "Skipped",
};

export const KIND_DOT: Record<Entry["kind"], string> = {
  core: "bg-core",
  nap: "bg-nap",
  skipped: "bg-skipped",
};

export const STATUS_LABEL: Record<SlotStatus, string> = {
  upcoming: "Up next",
  open: "Now",
  done: "Logged",
  missed: "Missed",
  skipped: "Skipped",
};

export const STATUS_CLASS: Record<SlotStatus, string> = {
  upcoming: "bg-muted text-muted-foreground",
  open: "bg-primary/12 text-primary",
  done: "bg-core/12 text-core",
  missed: "bg-skipped/12 text-skipped",
  skipped: "bg-skipped/12 text-skipped",
};
