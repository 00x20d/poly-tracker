import type { Entry, SleepKind } from "@/lib/types";

export interface LogSleepPrefill {
  kind: SleepKind;
  start: number;
  end?: number | null;
}

export interface LogSleepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialStart?: number | null;
  prefill?: LogSleepPrefill | null;
  entry?: Entry | null;
  openedAt: number;
  showNowButtons?: boolean;
  onSaved: (entry: Entry) => void;
  onQueued?: (entry: Entry) => void;
}

export interface FormState {
  step: number;
  kind: SleepKind;
  startMin: number;
  endMin: number;
  timeTouched: boolean;
  quality: number | null;
  energyBefore: number | null;
  energyAfter: number | null;
  sleepinessBefore: number | null;
  mood: number | null;
  focus: number | null;
  easeOfSleep: number | null;
  noSleep: boolean;
  onsetText: string;
  wakeText: string;
  caffeineText: string;
  substances: string;
  notes: string;
}
