import type { CSSProperties } from "react";
import type { Entry, EntryInput, ScheduleVersion } from "@/lib/types";
import { addDays, dayKey } from "@/lib/date";
import { entriesOnDay, matchEntriesToSlots, slotState, slotsForDay } from "@/lib/sleep";
import { AS_PLANNED_WINDOW_MS } from "./constants";
import type { DayView, SlotView } from "./types";

export function mergeEntryLists(previous: Entry[], incoming: Entry[]): Entry[] {
  const byId = new Map(previous.map((entry) => [entry.id, entry]));
  for (const entry of incoming) {
    const existing = byId.get(entry.id);
    if (!existing || entry.updatedAt >= existing.updatedAt) byId.set(entry.id, entry);
  }
  return [...byId.values()].sort((a, b) => b.startedAt - a.startedAt);
}

export function newEntryInput(kind: Entry["kind"], startedAt: number, extra: Partial<EntryInput> = {}): EntryInput {
  return {
    kind,
    startedAt,
    endedAt: null,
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
    substances: null,
    notes: null,
    source: "manual",
    ...extra,
  };
}

export function buildDayView({
  schedule,
  previousSchedule,
  entries,
  dayStartMs,
  now,
}: {
  schedule: ScheduleVersion | null;
  previousSchedule: ScheduleVersion | null;
  entries: Entry[];
  dayStartMs: number;
  now: number;
}): DayView {
  const slots = slotsForDay(schedule, dayStartMs);
  const dayEntries = entriesOnDay(entries, dayStartMs);
  const matches = matchEntriesToSlots(slots, dayEntries);

  const previousDay = addDays(dayStartMs, -1);
  const carriedSlots = slotsForDay(previousSchedule ?? schedule, previousDay).filter((slot) => slot.end > dayStartMs);
  const carriedMatches = matchEntriesToSlots(carriedSlots, entriesOnDay(entries, previousDay));

  const views: SlotView[] = [];
  for (const slot of carriedSlots) {
    const match = carriedMatches.get(slot.key) ?? null;
    const entry = match?.entry ?? null;
    const state = slotState(slot, entry, now);
    if (state === "missed" || state === "upcoming") continue;
    // A slot from last night stays visible only if it is still fresh enough to finish.
    if (now > slot.end + AS_PLANNED_WINDOW_MS) continue;
    views.push({
      ...slot,
      state,
      entry,
      driftMin: match?.driftMin ?? null,
      carried: true,
    });
  }

  for (const slot of slots) {
    const match = matches.get(slot.key) ?? null;
    views.push({
      ...slot,
      state: slotState(slot, match?.entry ?? null, now),
      entry: match?.entry ?? null,
      driftMin: match?.driftMin ?? null,
      carried: false,
    });
  }
  views.sort((a, b) => a.start - b.start);

  const matchedIds = new Set([...matches.values()].map((match) => match.entry.id));
  return {
    slots: views,
    extras: dayEntries.filter((entry) => !matchedIds.has(entry.id)).sort((a, b) => a.startedAt - b.startedAt),
    entries: [...dayEntries].sort((a, b) => a.startedAt - b.startedAt),
    dayStartMs,
  };
}

export function barPosition(startMin: number, durationMin: number): CSSProperties {
  const left = ((((Math.round(startMin) % 1440) + 1440) % 1440) / 1440) * 100;
  const width = Math.max((Math.max(durationMin, 8) / 1440) * 100, 0.9);
  return { left: `${left}%`, width: `${Math.min(width, 100 - left)}%` };
}

export function nextSleep(schedule: ScheduleVersion, now: number) {
  const today = dayKey(now);
  const items = schedule.blocks.map((block) => {
    const startMin = ((block.startMin % 1440) + 1440) % 1440;
    return { block, startMin, start: today + 60_000 * startMin };
  });
  if (items.length === 0) return null;

  const current = items.find(
    (item) => now >= item.start && now < item.start + 60_000 * item.block.durationMin,
  );
  if (current) return { ...current, end: current.start + 60_000 * current.block.durationMin };

  const upcoming = items.filter((item) => item.start > now).sort((a, b) => a.start - b.start)[0];
  if (upcoming) return { ...upcoming, end: upcoming.start + 60_000 * upcoming.block.durationMin };

  const first = items.slice().sort((a, b) => a.start - b.start)[0];
  return {
    block: first.block,
    startMin: first.startMin,
    start: first.start + 86_400_000,
    end: first.start + 60_000 * first.block.durationMin + 86_400_000,
  };
}
