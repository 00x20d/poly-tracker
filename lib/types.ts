export type SleepKind = "core" | "nap" | "skipped";
export type EntryKind = SleepKind;

export type EntrySource = "manual" | "timer" | string;

export interface Entry {
  id: string;
  kind: SleepKind;
  startedAt: number;
  endedAt: number | null;
  durationMin: number | null;
  onsetMin: number | null;
  wakeMin: number | null;
  quality: number | null;
  energyBefore: number | null;
  energyAfter: number | null;
  sleepinessBefore: number | null;
  mood: number | null;
  focus: number | null;
  easeOfSleep: number | null;
  caffeineMg: number | null;
  substances: string | null;
  notes: string | null;
  source: EntrySource;
  createdAt: number;
  updatedAt: number;
  pending?: boolean;
}

export type EntryInput = Pick<
  Entry,
  | "kind"
  | "startedAt"
  | "endedAt"
  | "onsetMin"
  | "wakeMin"
  | "quality"
  | "energyBefore"
  | "energyAfter"
  | "sleepinessBefore"
  | "mood"
  | "focus"
  | "easeOfSleep"
  | "caffeineMg"
  | "substances"
  | "notes"
  | "source"
>;

export type EntryPatch = Partial<EntryInput>;

export interface Checkin {
  id: string;
  at: number;
  energy: number | null;
  drowsiness: number | null;
  mood: number | null;
  focus: number | null;
  note: string | null;
  createdAt: number;
  updatedAt: number;
}

export type CheckinInput = Pick<
  Checkin,
  "energy" | "drowsiness" | "mood" | "focus" | "note"
> & { at: number };

export interface ScheduleBlock {
  label: string;
  kind: "core" | "nap";
  startMin: number;
  durationMin: number;
}

export interface ScheduleVersion {
  id: string;
  name: string;
  preset: string;
  blocks: ScheduleBlock[];
  timezone: string;
  effectiveFrom: number;
  createdAt: number;
}

export interface ScheduleResponse {
  schedule: ScheduleVersion | null;
  versions: ScheduleVersion[];
}

export interface ScheduleInput {
  name: string;
  preset: string;
  blocks: ScheduleBlock[];
  timezone: string;
  effectiveFrom: number;
}

export interface SleepSlot {
  key: string;
  blockIndex: number;
  label: string;
  kind: "core" | "nap";
  startMin: number;
  start: number;
  end: number;
  durationMin: number;
}

export interface SlotMatch {
  entry: Entry;
  window: SleepSlot;
  driftMin: number;
  distance: number;
}

export interface DailySummary {
  key: number;
  coreMin: number;
  napMin: number;
  totalMin: number;
  tibMin: number;
  efficiency: number | null;
  plannedMin: number;
  plannedSlots: number;
  keptSlots: number;
  logged: number;
  skipped: number;
  avgEnergyAfter: number | null;
  avgQuality: number | null;
}

export interface ExportBundle {
  exportedAt?: number;
  entries?: Entry[];
  checkins?: Checkin[];
  schedules?: ScheduleVersion[];
  schedule?: ScheduleVersion | null;
}

export interface ImportResult {
  entries: number;
  checkins: number;
  schedule?: boolean;
}
