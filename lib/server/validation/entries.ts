import type { Entry, EntryKind } from "../../types";
import { ApiError, assertRecord, finiteNumber, MAX_ENTRY_MS, optionalText, rating } from "./basic";

export interface NormalizedEntryFields {
  kind: EntryKind;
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
  source: string;
}

/** Validates a complete entry payload (POST and PUT). */
export function normalizeEntryInput(body: unknown, existing?: Entry): NormalizedEntryFields {
  const data = assertRecord(body);
  const base = existing as unknown as Record<string, unknown> | undefined;
  const pick = <T>(key: string, fallback: T): unknown => (data[key] !== undefined ? data[key] : base ? base[key] : fallback);

  const kind = pick("kind", "nap");
  if (kind !== "core" && kind !== "nap" && kind !== "skipped") {
    throw new ApiError("Sleep type must be core, nap, or skipped.");
  }

  const startedAt = finiteNumber(pick("startedAt", null));
  if (startedAt === null) throw new ApiError("Start time is required.");

  let endedAtRaw = pick("endedAt", null);
  if (endedAtRaw !== null) {
    const endedAt = finiteNumber(endedAtRaw);
    if (endedAt === null) throw new ApiError("End time must be a timestamp or null.");
    endedAtRaw = endedAt;
  }
  const endedAt = endedAtRaw as number | null;
  if (endedAt !== null && endedAt <= startedAt) {
    throw new ApiError("Check the start and end times — a sleep must be between 1 minute and 24 hours.");
  }
  if (endedAt !== null && endedAt - startedAt > MAX_ENTRY_MS) {
    throw new ApiError("That sleep is longer than a day — check the times.");
  }
  if (endedAt !== null && endedAt - startedAt < 60_000) {
    throw new ApiError("Check the start and end times — a sleep must be between 1 minute and 24 hours.");
  }

  const durationMin = endedAt === null ? null : Math.max(1, Math.round((endedAt - startedAt) / 60_000));

  const onsetRaw = pick("onsetMin", null);
  const wakeRaw = pick("wakeMin", null);
  const toWholeMinutes = (value: unknown, label: string): number | null => {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new ApiError(`${label} must be a number of minutes.`);
    }
    return Math.round(value);
  };
  let onsetMin = toWholeMinutes(onsetRaw, "Time to fall asleep");
  let wakeMin = toWholeMinutes(wakeRaw, "Time awake during sleep");

  if (kind === "skipped") {
    // A skipped slot records when it was meant to start; it has no sleep details.
    return {
      kind,
      startedAt,
      endedAt: null,
      durationMin: null,
      onsetMin: null,
      wakeMin: null,
      quality: null,
      energyBefore: null,
      energyAfter: null,
      sleepinessBefore: null,
      mood: null,
      focus: null,
      easeOfSleep: null,
      caffeineMg: null,
      substances: optionalText(pick("substances", null), 500, "Food or substances") ?? null,
      notes: optionalText(pick("notes", null), 2000, "Notes") ?? null,
      source: "manual",
    };
  }

  if (endedAt === null) {
    onsetMin = null;
    wakeMin = null;
  } else if ((onsetMin ?? 0) + (wakeMin ?? 0) > durationMin!) {
    throw new ApiError("Time awake can't exceed the time in bed.");
  }

  const readRating = (
    key: "quality" | "energyBefore" | "energyAfter" | "sleepinessBefore" | "mood" | "focus" | "easeOfSleep",
    label: string,
  ) => {
    const value = rating(pick(key, null), label);
    return value ?? null;
  };

  let caffeineMg: number | null = null;
  const caffeineRaw = pick("caffeineMg", null);
  if (caffeineRaw !== null && caffeineRaw !== undefined && caffeineRaw !== "") {
    const parsed = finiteNumber(caffeineRaw);
    if (parsed === null || parsed < 0 || parsed > 5000) {
      throw new ApiError("Caffeine must be between 0 and 5000 mg.");
    }
    caffeineMg = Math.round(parsed);
  }

  const sourceRaw = pick("source", "manual");
  const source = typeof sourceRaw === "string" && sourceRaw.trim() ? sourceRaw.trim().slice(0, 32) : "manual";

  return {
    kind,
    startedAt,
    endedAt,
    durationMin,
    onsetMin,
    wakeMin,
    quality: readRating("quality", "Sleep quality"),
    energyBefore: readRating("energyBefore", "Energy before sleep"),
    energyAfter: readRating("energyAfter", "Energy after sleep"),
    sleepinessBefore: readRating("sleepinessBefore", "Sleepiness before sleep"),
    mood: readRating("mood", "Mood"),
    focus: readRating("focus", "Focus"),
    easeOfSleep: readRating("easeOfSleep", "Ease of falling asleep"),
    caffeineMg,
    substances: optionalText(pick("substances", null), 500, "Food or substances") ?? null,
    notes: optionalText(pick("notes", null), 2000, "Notes") ?? null,
    source,
  };
}

/** Validates a partial entry update (PATCH). */
export function normalizeEntryPatch(body: unknown): Partial<NormalizedEntryFields> {
  const data = assertRecord(body);
  const forbidden = ["id", "createdAt", "updatedAt", "pending"] as const;
  const clean: Record<string, unknown> = { ...data };
  for (const key of forbidden) delete clean[key];
  return clean as Partial<NormalizedEntryFields>;
}

export function mergeEntryPatch(existing: Entry, patch: Record<string, unknown>): NormalizedEntryFields {
  // Validate the merged shape. Only known fields are read from `clean`.
  const allowed = new Set([
    "kind",
    "startedAt",
    "endedAt",
    "onsetMin",
    "wakeMin",
    "quality",
    "energyBefore",
    "energyAfter",
    "sleepinessBefore",
    "mood",
    "focus",
    "easeOfSleep",
    "caffeineMg",
    "substances",
    "notes",
    "source",
  ]);
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) if (allowed.has(key)) clean[key] = value;
  return normalizeEntryInput({ ...existing, ...clean });
}

export function makeEntry(fields: NormalizedEntryFields, id: string, existing?: Entry): Entry {
  const now = Date.now();
  return {
    id,
    ...fields,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}
