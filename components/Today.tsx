"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Clock, Moon, Pencil, Plus, WifiOff } from "lucide-react";
import type { Checkin, DailySummary, Entry, EntryInput, ScheduleResponse, ScheduleVersion, SleepSlot } from "@/lib/types";
import {
  addDays,
  dateInputValue,
  dayKey,
  formatClock,
  formatDayLabel,
  formatDuration,
  formatMinutes,
  formatMonthYear,
  formatUntil,
  formatWeekRange,
  formatWeekday,
  minutesOfDay,
  parseDateKey,
  startOfWeek,
} from "@/lib/date";
import { SCALES, ratingLabel } from "@/lib/ratings";
import {
  entryAsleep,
  entriesOnDay,
  matchEntriesToSlots,
  scheduleOn,
  slotState,
  slotsForDay,
  summarizeDays,
  totalBlocks,
} from "@/lib/sleep";
import { PLAN_PRESETS, browserTimezone, presetById } from "@/lib/schedule";
import {
  OFFLINE_READ_EVENT,
  createEntry,
  deleteEntry,
  fetchCheckins,
  fetchEntries,
  fetchEntriesRange,
  fetchSchedule,
  isOfflineError,
  saveSchedule,
} from "@/lib/api";
import {
  clearOutbox,
  flushOutbox,
  getOutbox,
  mergeOutboxEntries,
} from "@/lib/outbox";
import { cn } from "@/lib/utils";
import { CheckinDialog } from "./CheckinDialog";
import { LogSleepDialog } from "./LogSleepDialog";

const SLEEPING_KEY = "intervals.sleepingSince";
const AS_PLANNED_WINDOW_MS = 3 * 60 * 60 * 1000;
const LONG_TIMER_MS = 10 * 60 * 60 * 1000;

type SlotStatus = "upcoming" | "open" | "done" | "missed" | "skipped";

interface SlotView extends SleepSlot {
  state: SlotStatus;
  entry: Entry | null;
  driftMin: number | null;
  carried: boolean;
}

interface DayView {
  slots: SlotView[];
  extras: Entry[];
  entries: Entry[];
  dayStartMs: number;
}

interface SleepPrefill {
  kind: "core" | "nap" | "skipped";
  start: number;
  end?: number | null;
}

const KIND_LABEL: Record<Entry["kind"], string> = {
  core: "Core",
  nap: "Nap",
  skipped: "Skipped",
};

const KIND_DOT: Record<Entry["kind"], string> = {
  core: "bg-core",
  nap: "bg-nap",
  skipped: "bg-skipped",
};

const STATUS_LABEL: Record<SlotStatus, string> = {
  upcoming: "Up next",
  open: "Now",
  done: "Logged",
  missed: "Missed",
  skipped: "Skipped",
};

const STATUS_CLASS: Record<SlotStatus, string> = {
  upcoming: "bg-muted text-muted-foreground",
  open: "bg-primary/12 text-primary",
  done: "bg-core/12 text-core",
  missed: "bg-skipped/12 text-skipped",
  skipped: "bg-skipped/12 text-skipped",
};

function mergeEntryLists(previous: Entry[], incoming: Entry[]): Entry[] {
  const byId = new Map(previous.map((entry) => [entry.id, entry]));
  for (const entry of incoming) {
    const existing = byId.get(entry.id);
    if (!existing || entry.updatedAt >= existing.updatedAt) byId.set(entry.id, entry);
  }
  return [...byId.values()].sort((a, b) => b.startedAt - a.startedAt);
}

function newEntryInput(kind: Entry["kind"], startedAt: number, extra: Partial<EntryInput> = {}): EntryInput {
  return {
    kind,
    startedAt,
    endedAt: null,
    onsetMin: null,
    wakeMin: null,
    quality: null,
    energyBefore: null,
    energyAfter: null,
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

function buildDayView({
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

function barPosition(startMin: number, durationMin: number): CSSProperties {
  const left = ((((Math.round(startMin) % 1440) + 1440) % 1440) / 1440) * 100;
  const width = Math.max((Math.max(durationMin, 8) / 1440) * 100, 0.9);
  return { left: `${left}%`, width: `${Math.min(width, 100 - left)}%` };
}

/* -------------------------------------------------------------------------- */
/* Offline banner                                                              */
/* -------------------------------------------------------------------------- */

function OfflineBanner() {
  const [state, setState] = useState<{ offline: boolean; cachedAt: number | null }>({
    offline: false,
    cachedAt: null,
  });

  useEffect(() => {
    const onRead = (event: Event) => {
      const detail = (event as CustomEvent<number | null>).detail;
      setState(detail === null ? { offline: false, cachedAt: null } : { offline: true, cachedAt: detail });
    };
    const onOffline = () => setState((previous) => (previous.offline ? previous : { offline: true, cachedAt: null }));
    const onOnline = () => setState({ offline: false, cachedAt: null });

    window.addEventListener(OFFLINE_READ_EVENT, onRead);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    if (navigator.onLine === false) onOffline();
    return () => {
      window.removeEventListener(OFFLINE_READ_EVENT, onRead);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  if (!state.offline) return null;

  const syncedAt =
    state.cachedAt === null
      ? null
      : new Date(state.cachedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <WifiOff className="size-3.5 shrink-0" aria-hidden />
      {syncedAt
        ? `Offline — showing what was synced at ${syncedAt}.`
        : "Offline — new saves stay on this device until you're back."}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                       */
/* -------------------------------------------------------------------------- */

function PageHeader({ label }: { label: string }) {
  return (
    <header>
      <h1 className="text-[15px] font-semibold uppercase tracking-[0.14em]">{label}</h1>
    </header>
  );
}

function EmptyState({ Icon, title, body }: { Icon: typeof Moon; title: string; body?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="mt-4 text-sm font-medium">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">{body}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Week strip                                                                  */
/* -------------------------------------------------------------------------- */

const LONG_DAY = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  day: "numeric",
  month: "long",
});

function WeekStrip({
  selectedDayStartMs,
  todayDayStartMs,
  days,
  onSelect,
}: {
  selectedDayStartMs: number;
  todayDayStartMs: number;
  days: DailySummary[];
  onSelect: (dayStartMs: number) => void;
}) {
  const weekStart = startOfWeek(selectedDayStartMs);
  const canGoNext = weekStart < startOfWeek(todayDayStartMs);

  const moveWeek = (direction: -1 | 1) => {
    const next = addDays(selectedDayStartMs, 7 * direction);
    onSelect(next > todayDayStartMs ? todayDayStartMs : next);
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="relative flex min-w-0 flex-1 cursor-pointer flex-col items-start">
          <span className="max-w-full truncate text-base font-semibold tracking-tight">
            {formatMonthYear(selectedDayStartMs)}
          </span>
          <span className="text-[11px] tabular-nums text-muted-foreground">{formatWeekRange(weekStart)}</span>
          <input
            type="date"
            value={dateInputValue(selectedDayStartMs)}
            max={dateInputValue(todayDayStartMs)}
            onChange={(event) => {
              const next = parseDateKey(event.target.value);
              if (next !== null && next <= todayDayStartMs) onSelect(next);
            }}
            aria-label="Jump to a date"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => moveWeek(-1)}
            aria-label="Previous week"
            className="grid size-9 place-items-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => moveWeek(1)}
            disabled={!canGoNext}
            aria-label="Next week"
            className="grid size-9 place-items-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 disabled:hover:bg-background"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1">
        {days.map((day) => {
          const selected = day.key === selectedDayStartMs;
          const isToday = day.key === todayDayStartMs;
          const future = day.key > todayDayStartMs;
          const barTotal =
            day.plannedMin > 0 ? Math.max(day.plannedMin, day.totalMin, 1) : Math.max(480, day.totalMin, 1);
          const corePct = Math.min(100, Math.round((day.coreMin / barTotal) * 100));
          const napPct = Math.min(100 - corePct, Math.round((day.napMin / barTotal) * 100));
          const allSkipped = day.totalMin === 0 && day.skipped > 0;
          const summary = day.totalMin > 0 ? formatDuration(day.totalMin) : "nothing logged";
          const planned = day.plannedMin > 0 ? ` of ${formatDuration(day.plannedMin)} planned` : "";

          return (
            <button
              key={day.key}
              type="button"
              onClick={() => onSelect(day.key)}
              disabled={future}
              aria-pressed={selected}
              aria-label={`${LONG_DAY.format(day.key)}: ${summary}${planned}${day.skipped > 0 ? `, ${day.skipped} skipped` : ""}`}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-2 transition-colors",
                selected ? "ring-1 ring-primary/30" : "hover:bg-muted/60",
                future && "opacity-40 hover:bg-transparent",
              )}
            >
              <span
                className={cn(
                  "text-[9px] font-medium uppercase tracking-[0.08em] text-muted-foreground",
                  selected && "text-primary",
                )}
              >
                {formatWeekday(day.key)}
              </span>
              <span
                className={cn(
                  "text-[17px] font-semibold leading-none tabular-nums sm:text-lg",
                  isToday && !selected && "text-primary",
                  day.totalMin === 0 && day.skipped === 0 && !isToday && "text-muted-foreground",
                )}
              >
                {new Date(day.key).getDate()}
              </span>
              <span className="relative mt-0.5 h-1 w-6 overflow-hidden rounded-full bg-muted sm:w-8">
                {corePct > 0 && (
                  <span className="absolute inset-y-0 left-0 bg-core" style={{ width: `${corePct}%` }} />
                )}
                {napPct > 0 && (
                  <span
                    className="absolute inset-y-0 bg-nap"
                    style={{ left: `${corePct}%`, width: `${napPct}%` }}
                  />
                )}
                {allSkipped && <span className="absolute inset-0 bg-skipped/60" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Next sleep banner                                                           */
/* -------------------------------------------------------------------------- */

function nextSleep(schedule: ScheduleVersion, now: number) {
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

function NextSleepBanner({ now, schedule }: { now: number; schedule: ScheduleVersion | null }) {
  const next = schedule ? nextSleep(schedule, now) : null;

  if (!schedule || !next) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border px-4 py-3.5">
        <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">
          Pick a schedule in Settings and your next sleep shows up here.
        </p>
      </div>
    );
  }

  const open = now >= next.start;
  const label = `${next.block.kind === "core" ? "Core sleep" : "Nap"} · ${formatMinutes(next.block.startMin)}`;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary/8 px-4 py-3.5">
      <Moon className="size-4 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {open ? "Sleep window open" : "Next up"}
        </p>
        <p className="truncate text-sm font-medium">{label}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums">
          {open ? `until ${formatMinutes(next.block.startMin + next.block.durationMin)}` : formatUntil(next.start - now)}
        </p>
        <p className="text-xs text-muted-foreground">{formatDuration(next.block.durationMin)}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Today so far                                                                */
/* -------------------------------------------------------------------------- */

function TodayTotal({ entries, slots, title }: { entries: Entry[]; slots: SlotView[]; title: string }) {
  const asleep = entries.reduce((sum, entry) => sum + (entryAsleep(entry) ?? 0), 0);
  const carriedAsleep = slots
    .filter((slot) => slot.carried && slot.entry && slot.entry.kind !== "skipped")
    .reduce((sum, slot) => sum + (slot.entry ? (entryAsleep(slot.entry) ?? 0) : 0), 0);
  const inBed = entries.reduce((sum, entry) => sum + (entry.durationMin ?? 0), 0);
  const ownSlots = slots.filter((slot) => !slot.carried);
  const planned = ownSlots.reduce((sum, slot) => sum + slot.durationMin, 0);
  const done = ownSlots.filter((slot) => slot.state === "done").length;
  const skipped = ownSlots.filter((slot) => slot.state === "skipped").length;
  const progress = planned > 0 ? Math.min(100, Math.round((asleep / planned) * 100)) : 0;

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{title}</p>
          <p className="mt-1 text-2xl font-semibold leading-tight tabular-nums">{formatDuration(asleep)}</p>
          <p className="text-xs text-muted-foreground">
            {planned > 0 ? `of ${formatDuration(planned)} planned` : "no schedule yet"}
            {inBed > asleep && ` · ${formatDuration(inBed)} in bed`}
          </p>
          {carriedAsleep > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {formatDuration(carriedAsleep)} from last night, counted yesterday
            </p>
          )}
        </div>
        <p className="shrink-0 text-right text-xs text-muted-foreground">
          {done} of {ownSlots.length} sleeps
          {skipped > 0 && (
            <>
              <br />
              {skipped} skipped
            </>
          )}
        </p>
      </div>
      {planned > 0 && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-core transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Slot list                                                                   */
/* -------------------------------------------------------------------------- */

function slotSubtitle(slot: SlotView, now: number, isToday: boolean): string | null {
  if (slot.state === "done" && slot.entry) {
    if (slot.entry.kind === "skipped") return null;
    const parts: string[] = [];
    if (slot.entry.endedAt !== null) {
      parts.push(`${formatClock(slot.entry.startedAt)}–${formatClock(slot.entry.endedAt)}`);
    }
    const asleep = entryAsleep(slot.entry);
    parts.push(asleep === 0 ? "didn't sleep" : `asleep ${formatDuration(asleep)}`);
    if (slot.driftMin !== null) {
      const drift = slot.driftMin;
      parts.push(drift === 0 ? "on time" : drift > 0 ? `${drift}m late` : `${-drift}m early`);
    }
    if (slot.carried) parts.push("counted yesterday");
    if (slot.entry.pending) parts.push("waiting to sync");
    return parts.join(" · ");
  }
  if (slot.carried) return "Log it when you wake";
  if (slot.state === "skipped" || slot.state === "missed") return null;
  if (slot.state === "open") return "Log it when you wake";
  if (isToday) return `In ${formatUntil(slot.start - now)}`;
  return null;
}

function TodaySlots({
  slots,
  extras,
  now,
  isToday,
  busyKey,
  onLog,
  onLogAsPlanned,
  asPlannedWindowMs,
  onSkip,
  onUndo,
  onEdit,
}: {
  slots: SlotView[];
  extras: Entry[];
  now: number;
  isToday: boolean;
  busyKey: string | null;
  onLog: (slot: SlotView) => void;
  onLogAsPlanned?: (slot: SlotView) => void;
  asPlannedWindowMs?: number;
  onSkip: (slot: SlotView) => void;
  onUndo: (slot: SlotView) => void;
  onEdit: (entry: Entry) => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">{isToday ? "Today's sleeps" : "This day's sleeps"}</h2>
      </div>

      <ul className="space-y-2">
        {slots.map((slot) => {
          const busy = busyKey === slot.key;
          const startMin = minutesOfDay(slot.start);
          const subtitle = slotSubtitle(slot, now, isToday);
          const canLogAsPlanned =
            !!onLogAsPlanned &&
            !slot.carried &&
            slot.state === "missed" &&
            now - slot.end <= (asPlannedWindowMs ?? AS_PLANNED_WINDOW_MS);

          return (
            <li
              key={slot.key}
              className={cn(
                "rounded-2xl border bg-card px-3.5 py-3",
                slot.state === "open" ? "border-primary/35" : "border-border",
              )}
            >
              <div className="flex items-start gap-3">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", KIND_DOT[slot.kind])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {slot.carried ? `${slot.label} (last night)` : slot.label}
                    <span className="font-normal text-muted-foreground">
                      {" · "}
                      {formatMinutes(startMin)}–{formatMinutes(startMin + slot.durationMin)}
                    </span>
                  </p>
                  {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    STATUS_CLASS[slot.state],
                  )}
                >
                  {STATUS_LABEL[slot.state]}
                </span>
              </div>

              {(slot.state === "open" || slot.state === "missed") && (
                <div className="mt-2 flex flex-wrap gap-2 pl-5">
                  {canLogAsPlanned && onLogAsPlanned && (
                    <button
                      type="button"
                      onClick={() => onLogAsPlanned(slot)}
                      disabled={busy}
                      aria-label={`Log ${slot.label} as planned`}
                      className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {busy ? "Saving…" : "As planned"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onLog(slot)}
                    disabled={busy}
                    className={cn(
                      "h-8 rounded-lg px-3 text-xs font-semibold disabled:opacity-60",
                      canLogAsPlanned
                        ? "border border-border text-foreground"
                        : "bg-primary text-primary-foreground",
                    )}
                  >
                    Log it
                  </button>
                  <button
                    type="button"
                    onClick={() => onSkip(slot)}
                    disabled={busy}
                    className="h-8 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
                  >
                    {busy ? "Saving…" : "Skip"}
                  </button>
                </div>
              )}

              {slot.state === "upcoming" && (
                <div className="mt-2 pl-5">
                  <button
                    type="button"
                    onClick={() => onSkip(slot)}
                    disabled={busy}
                    className="h-8 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
                  >
                    {busy ? "Saving…" : "Skip"}
                  </button>
                </div>
              )}

              {slot.state === "skipped" && (
                <div className="mt-2 pl-5">
                  <button
                    type="button"
                    onClick={() => onUndo(slot)}
                    disabled={busy}
                    className="h-8 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
                  >
                    {busy ? "Undoing…" : "Undo skip"}
                  </button>
                </div>
              )}

              {slot.state === "done" && slot.entry && (
                <div className="mt-2 pl-5">
                  <button
                    type="button"
                    onClick={() => onEdit(slot.entry as Entry)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-3" aria-hidden />
                    Edit
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {extras.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
            {isToday ? "Also logged today" : "Also logged"}
          </p>
          <ul className="space-y-2">
            {extras.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-2"
              >
                <span className={cn("size-2 shrink-0 rounded-full", KIND_DOT[entry.kind])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">
                    {KIND_LABEL[entry.kind]}
                    <span className="text-muted-foreground">
                      {" · "}
                      {entry.endedAt !== null
                        ? `${formatClock(entry.startedAt)}–${formatClock(entry.endedAt)}`
                        : formatClock(entry.startedAt)}
                    </span>
                  </p>
                  {entry.kind !== "skipped" && (
                    <p className="text-[11px] text-muted-foreground">
                      {entryAsleep(entry) === 0 ? "didn't sleep" : `asleep ${formatDuration(entryAsleep(entry))}`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onEdit(entry)}
                  aria-label="Edit entry"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Plan vs actual                                                              */
/* -------------------------------------------------------------------------- */

function PlanVsActual({
  now,
  schedule,
  entries,
  dayStartMs,
  showNow = true,
}: {
  now: number;
  schedule: ScheduleVersion | null;
  entries: Entry[];
  dayStartMs: number;
  showNow?: boolean;
}) {
  const plan = (schedule?.blocks ?? []).map((block, index) => ({
    key: `plan-${index}-${block.startMin}`,
    startMin: ((block.startMin % 1440) + 1440) % 1440,
    durationMin: block.durationMin,
    tone: block.kind,
  }));

  const actual: { key: string; startMin: number; durationMin: number; tone: Entry["kind"] }[] = [];
  for (const entry of entries) {
    const startMin = (entry.startedAt - dayStartMs) / 60_000;
    if (startMin < 0 || startMin >= 1440) continue;
    const durationMin = entry.endedAt === null ? 0 : Math.round((entry.endedAt - entry.startedAt) / 60_000);
    actual.push({ key: entry.id, startMin, durationMin, tone: entry.kind });
  }

  const nowMin = (now - dayStartMs) / 60_000;
  const ticks = [0, 360, 720, 1080, 1440];
  const planned = totalBlocks(schedule?.blocks ?? []);

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Plan vs actual</h2>
        <p className="text-xs text-muted-foreground">{schedule ? `${formatDuration(planned)} planned` : "No schedule yet"}</p>
      </div>

      <div className="mt-3 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="w-10 shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">Plan</span>
          <div className="relative h-6 flex-1 rounded-md bg-muted/60">
            {plan.map((item) => (
              <span
                key={item.key}
                title={`${formatMinutes(item.startMin)}–${formatMinutes(item.startMin + item.durationMin)} · ${formatDuration(item.durationMin)}`}
                className={cn(
                  "absolute inset-y-0.5 rounded-[4px] border",
                  item.tone === "core" ? "border-core/60 bg-core/25" : "border-nap/60 bg-nap/25",
                )}
                style={barPosition(item.startMin, item.durationMin)}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-10 shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">Actual</span>
          <div className="relative h-8 flex-1 rounded-md bg-muted/60">
            {actual.map((item) => (
              <span
                key={item.key}
                title={`${formatMinutes(item.startMin)}–${formatMinutes(item.startMin + item.durationMin)}${
                  item.durationMin > 0 ? ` · ${formatDuration(item.durationMin)}` : ""
                }`}
                className={cn(
                  "absolute inset-y-1 rounded-[4px]",
                  item.tone === "core" && "bg-core",
                  item.tone === "nap" && "bg-nap",
                  item.tone === "skipped" && "bg-skipped",
                )}
                style={barPosition(item.startMin, item.durationMin)}
              />
            ))}
            {showNow && nowMin >= 0 && nowMin <= 1440 && (
              <span
                aria-hidden
                className="absolute inset-y-0 w-px bg-foreground/40"
                style={{ left: `${(nowMin / 1440) * 100}%` }}
              />
            )}
          </div>
        </div>
      </div>

      <div className="relative mt-1 ml-12 h-4">
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute -translate-x-1/2 text-[10px] tabular-nums text-muted-foreground"
            style={{ left: `${(tick / 1440) * 100}%` }}
          >
            {formatMinutes(tick)}
          </span>
        ))}
      </div>

      <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-core" aria-hidden /> Core
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-nap" aria-hidden /> Nap
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-skipped" aria-hidden /> Skipped
        </li>
      </ul>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Pick a schedule                                                             */
/* -------------------------------------------------------------------------- */

function PickSchedule({ onSaved }: { onSaved: (schedule: ScheduleResponse) => void }) {
  const [busyPreset, setBusyPreset] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (presetId: string) => {
    const preset = presetById(presetId);
    if (!preset) return;
    setBusyPreset(presetId);
    setError(null);
    try {
      const data = await saveSchedule({
        name: preset.name,
        preset: preset.id,
        blocks: preset.blocks,
        timezone: browserTimezone(),
        effectiveFrom: dayKey(Date.now()),
      });
      onSaved(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that schedule.");
      setBusyPreset(null);
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Pick a schedule to start</h2>
      <div className="grid grid-cols-2 gap-2">
        {PLAN_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => void choose(preset.id)}
            disabled={busyPreset !== null}
            className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-muted disabled:opacity-60"
          >
            <span className="text-sm font-medium">{preset.name}</span>
            <span className="text-xs text-muted-foreground">
              {busyPreset === preset.id ? "Saving…" : formatDuration(totalBlocks(preset.blocks))}
            </span>
            <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{preset.blurb}</span>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Check-in card                                                               */
/* -------------------------------------------------------------------------- */

function CheckInCard({ last, onSaved }: { last: Checkin | null; onSaved: (checkin: Checkin) => void }) {
  const [dialog, setDialog] = useState({ open: false, key: 0 });
  const labels =
    last === null
      ? ""
      : [
          ratingLabel(SCALES.energy, last.energy),
          ratingLabel(SCALES.sleepiness, last.drowsiness),
          ratingLabel(SCALES.mood, last.mood),
          ratingLabel(SCALES.focus, last.focus),
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <>
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">Right now</h2>
          <p className="text-[11px] text-muted-foreground">
            {last === null ? "a quick check-in" : `${formatDayLabel(last.at)} · ${formatClock(last.at)}`}
          </p>
        </div>
        {last === null ? (
          <p className="mt-2 text-xs text-muted-foreground">Energy, sleepiness, mood and focus — one tap each.</p>
        ) : (
          <p className="mt-2 truncate text-sm" title={labels}>
            {labels || "Checked in"}
          </p>
        )}
        <button
          type="button"
          onClick={() => setDialog((previous) => ({ open: true, key: previous.key + 1 }))}
          className="mt-3 h-10 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
        >
          Check in
        </button>
      </section>

      {dialog.key > 0 && (
        <CheckinDialog
          open={dialog.open}
          checkin={null}
          onOpenChange={(open) => setDialog((previous) => (previous.open === open ? previous : { ...previous, open }))}
          onSaved={onSaved}
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Today page                                                                  */
/* -------------------------------------------------------------------------- */

export default function Today() {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [scheduleState, setScheduleState] = useState<ScheduleResponse>({ schedule: null, versions: [] });
  const [latestCheckin, setLatestCheckin] = useState<Checkin | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [sleepingSince, setSleepingSince] = useState<number | null>(null);
  const [outboxCount, setOutboxCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [flushing, setFlushing] = useState(false);
  const [loadedWeek, setLoadedWeek] = useState<number | null>(null);
  const flushingRef = useRef(false);

  const [dialogState, setDialogState] = useState<{
    open: boolean;
    entry: Entry | null;
    prefill: SleepPrefill | null;
    openedAt: number;
    key: number;
  }>({ open: false, entry: null, prefill: null, openedAt: 0, key: 0 });

  const loadLatest = useCallback(async () => {
    try {
      const [remote, pending] = await Promise.all([fetchEntries(120), getOutbox()]);
      setEntries((previous) => mergeEntryLists(previous ?? [], mergeOutboxEntries(remote, pending)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your entries.");
      const pending = await getOutbox();
      setEntries((previous) => previous ?? mergeOutboxEntries([], pending));
    }
  }, []);

  const flushPending = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    setFlushing(true);
    try {
      const result = await flushOutbox((payload, id) => createEntry(payload, id), isOfflineError);
      if (result.sent > 0) await loadLatest();
      setSyncError(result.failed[0]?.message ?? null);
    } finally {
      flushingRef.current = false;
      setFlushing(false);
      setOutboxCount((await getOutbox()).length);
    }
  }, [loadLatest]);

  useEffect(() => {
    let active = true;
    (async () => {
      const raw = window.localStorage.getItem(SLEEPING_KEY);
      const parsed = raw ? Number(raw) : Number.NaN;
      const storedTimer = Number.isFinite(parsed) ? parsed : null;
      if (active && storedTimer) setSleepingSince(storedTimer);

      await flushPending();

      try {
        const [remote, pending] = await Promise.all([fetchEntries(120), getOutbox()]);
        if (active) {
          setEntries((previous) => mergeEntryLists(previous ?? [], mergeOutboxEntries(remote, pending)));
        }
      } catch (caught) {
        if (!active) return;
        setError(
          navigator.onLine === false
            ? "You're offline. Saves stay on this device until the connection is back."
            : caught instanceof Error
              ? caught.message
              : "Could not load your entries.",
        );
        const pending = await getOutbox();
        if (active) setEntries((previous) => previous ?? mergeOutboxEntries([], pending));
      }

      try {
        const data = await fetchSchedule();
        if (active) setScheduleState(data);
      } catch {
        // The rest of the page still works without a schedule.
      }

      try {
        const list = await fetchCheckins(1);
        if (active) setLatestCheckin(list[0] ?? null);
      } catch {
        // Check-ins are optional.
      }
    })();

    return () => {
      active = false;
    };
  }, [flushPending]);

  useEffect(() => {
    void (async () => setOutboxCount((await getOutbox()).length))();
    const onOnline = () => void flushPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushPending]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initial = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, []);

  const todayStart = now === null ? null : dayKey(now);
  const selectedDayStart = (selectedDate === null ? null : parseDateKey(selectedDate)) ?? todayStart;
  const weekStart = selectedDayStart === null ? null : startOfWeek(selectedDayStart);

  useEffect(() => {
    if (weekStart === null) return;
    let active = true;
    (async () => {
      try {
        const weekEntries = await fetchEntriesRange(addDays(weekStart, -1), addDays(weekStart, 7), 500);
        if (!active) return;
        setEntries((previous) => mergeEntryLists(previous ?? [], weekEntries));
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load that week.");
      } finally {
        if (active) setLoadedWeek(weekStart);
      }
    })();
    return () => {
      active = false;
    };
  }, [weekStart]);

  const isToday = todayStart !== null && selectedDayStart !== null && selectedDayStart === todayStart;
  const versions = scheduleState.versions;
  const schedule = selectedDayStart === null ? null : scheduleOn(versions, selectedDayStart);
  const previousSchedule = selectedDayStart === null ? null : scheduleOn(versions, addDays(selectedDayStart, -1));
  const latestSchedule =
    versions.length > 0 ? versions.reduce((latest, version) => (version.effectiveFrom > latest.effectiveFrom ? version : latest)) : null;

  const dayView = useMemo(
    () =>
      now === null || selectedDayStart === null
        ? null
        : buildDayView({
            schedule,
            previousSchedule,
            entries: entries ?? [],
            dayStartMs: selectedDayStart,
            now,
          }),
    [schedule, previousSchedule, entries, now, selectedDayStart],
  );

  const weekSummary = useMemo(
    () => (weekStart === null || now === null ? [] : summarizeDays(entries ?? [], versions, now, weekStart, 7)),
    [entries, versions, now, weekStart],
  );

  const upsertEntry = (entry: Entry) => {
    setEntries((previous) => {
      const rows = previous ?? [];
      return (rows.some((row) => row.id === entry.id) ? rows.map((row) => (row.id === entry.id ? entry : row)) : [entry, ...rows]).sort(
        (a, b) => b.startedAt - a.startedAt,
      );
    });
  };

  const openLogDialog = (prefill: SleepPrefill | null, entry: Entry | null = null) => {
    setDialogState((previous) => ({
      open: true,
      entry,
      prefill,
      openedAt: Date.now(),
      key: previous.key + 1,
    }));
  };

  const createAndStore = async (input: EntryInput, keyToMark: string | null) => {
    setBusyKey(keyToMark);
    setError(null);
    try {
      const saved = await createEntry(input);
      upsertEntry(saved);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that.");
    } finally {
      setBusyKey(null);
    }
  };

  const undoSlot = async (slot: SlotView) => {
    if (!slot.entry) return;
    const id = slot.entry.id;
    setBusyKey(slot.key);
    setError(null);
    try {
      await deleteEntry(id);
      setEntries((previous) => (previous ?? []).filter((entry) => entry.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not undo that.");
    } finally {
      setBusyKey(null);
    }
  };

  const discardPending = async () => {
    await clearOutbox();
    setOutboxCount(0);
    setSyncError(null);
    setEntries((previous) => (previous ?? []).filter((entry) => !entry.pending));
    await loadLatest();
  };

  const hasSchedule = !!(schedule && schedule.blocks.length > 0);
  const noDataYet = entries !== null && entries.length === 0 && versions.length === 0;
  const recentEntries = isToday ? (entries?.slice(0, 8) ?? []) : (dayView?.entries ?? []);
  const oldTimer = sleepingSince !== null && now !== null && now - sleepingSince > LONG_TIMER_MS;
  const loading = now === null || entries === null || dayView === null;
  const weekLoading = (weekStart === null || loadedWeek !== weekStart) && (dayView?.entries.length ?? 0) === 0;

  return (
    <div className="space-y-6">
      <PageHeader label="Today" />
      <OfflineBanner />

      {todayStart !== null && selectedDayStart !== null && weekStart !== null && (
        <WeekStrip
          selectedDayStartMs={selectedDayStart}
          todayDayStartMs={todayStart}
          days={weekSummary}
          onSelect={(day) => setSelectedDate(day === todayStart ? null : dateInputValue(day))}
        />
      )}

      {isToday ? (
        sleepingSince !== null ? (
          <div className="rounded-2xl border border-primary/30 bg-primary/8 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Sleeping since {formatClock(sleepingSince)}</p>
                {oldTimer && <p className="text-xs text-muted-foreground">Old timer — discard it if it isn&apos;t real.</p>}
              </div>
              <Moon className="size-5 shrink-0 text-primary" aria-hidden />
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  window.localStorage.removeItem(SLEEPING_KEY);
                  setSleepingSince(null);
                  openLogDialog({ kind: "nap", start: sleepingSince, end: Date.now() });
                }}
                className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
              >
                I&apos;m awake — log it
              </button>
              {oldTimer && (
                <button
                  type="button"
                  onClick={() => {
                    window.localStorage.removeItem(SLEEPING_KEY);
                    setSleepingSince(null);
                  }}
                  className="h-11 shrink-0 rounded-xl border border-border px-4 text-sm font-medium"
                >
                  Discard
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openLogDialog(null)}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
            >
              <Plus className="size-4" aria-hidden />
              Log sleep
            </button>
            <button
              type="button"
              onClick={() => {
                const startedAt = Date.now();
                window.localStorage.setItem(SLEEPING_KEY, String(startedAt));
                setSleepingSince(startedAt);
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted"
            >
              <Moon className="size-4" aria-hidden />
              Going to sleep
            </button>
          </div>
        )
      ) : (
        <button
          type="button"
          onClick={() => {
            if (isToday || selectedDayStart === null) {
              openLogDialog(null);
              return;
            }
            const end = selectedDayStart + 21_600_000;
            openLogDialog({ kind: "nap", start: end - 1_800_000, end });
          }}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" aria-hidden />
          Log sleep on this day
        </button>
      )}

      {outboxCount > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {syncError
                ? `${outboxCount} ${outboxCount === 1 ? "save" : "saves"} couldn't be sent`
                : `${outboxCount} ${outboxCount === 1 ? "save" : "saves"} waiting for a connection`}
            </p>
            {syncError && <p className="truncate text-[11px] text-skipped">{syncError}</p>}
          </div>
          <div className="flex shrink-0 gap-2">
            {syncError && (
              <button
                type="button"
                onClick={() => void discardPending()}
                disabled={flushing}
                className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-medium disabled:opacity-60"
              >
                Discard
              </button>
            )}
            <button
              type="button"
              onClick={() => void flushPending()}
              disabled={flushing}
              className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-medium disabled:opacity-60"
            >
              {flushing ? "Syncing…" : "Retry"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}

      {loading || weekLoading ? (
        <div className="space-y-2" aria-busy="true">
          <div className="h-24 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-44 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      ) : (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start lg:gap-x-6">
          <div className="contents lg:block lg:space-y-6">
            <div className="order-1">
              <TodayTotal
                entries={dayView.entries}
                slots={dayView.slots}
                title={isToday ? "Today so far" : formatDayLabel(dayView.dayStartMs)}
              />
            </div>

            <div className="order-3">
              {hasSchedule ? (
                <TodaySlots
                  slots={dayView.slots}
                  extras={dayView.extras}
                  now={now}
                  isToday={isToday}
                  busyKey={busyKey}
                  onLog={(slot) => {
                    const end = Math.min(Date.now(), slot.end);
                    openLogDialog({
                      kind: slot.kind,
                      start: slot.start,
                      end: end > slot.start ? end : slot.end,
                    });
                  }}
                  onLogAsPlanned={(slot) =>
                    void createAndStore(
                      newEntryInput(slot.kind, slot.start, { endedAt: slot.end, source: "planned" }),
                      `${slot.key}-planned`,
                    )
                  }
                  asPlannedWindowMs={AS_PLANNED_WINDOW_MS}
                  onSkip={(slot) =>
                    void createAndStore(newEntryInput("skipped", slot.start, { source: "planned" }), slot.key)
                  }
                  onUndo={(slot) => void undoSlot(slot)}
                  onEdit={(entry) => openLogDialog(null, entry)}
                />
              ) : noDataYet ? (
                <PickSchedule
                  onSaved={(response) => {
                    setScheduleState(response);
                    void loadLatest();
                  }}
                />
              ) : (
                <section className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-sm font-semibold">{isToday ? "Recent entries" : "Entries"}</h2>
                    {(entries?.length ?? 0) > 0 && (
                      <span className="text-xs text-muted-foreground">{entries?.length} total</span>
                    )}
                  </div>
                  {recentEntries.length === 0 ? (
                    <EmptyState Icon={Moon} title="Nothing logged yet" />
                  ) : (
                    <ul className="space-y-2">
                      {recentEntries.map((entry) => {
                        const kind = KIND_LABEL[entry.kind];
                        return (
                          <li
                            key={entry.id}
                            className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3"
                          >
                            <span className={cn("size-2 shrink-0 rounded-full", KIND_DOT[entry.kind])} aria-hidden />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium">
                                {kind}
                                {entry.kind !== "skipped" && entry.endedAt !== null && (
                                  <span className="font-normal text-muted-foreground">
                                    {" · "}
                                    {formatClock(entry.startedAt)}–{formatClock(entry.endedAt)}
                                  </span>
                                )}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {entry.pending ? "waiting to sync" : formatDayLabel(entry.startedAt)}
                                {entry.notes ? ` · ${entry.notes}` : ""}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-sm font-medium tabular-nums">{formatDuration(entry.durationMin)}</p>
                              {entry.quality !== null && (
                                <p className="text-xs text-muted-foreground">
                                  {ratingLabel(SCALES.sleepQuality, entry.quality)}
                                </p>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}
            </div>
          </div>

          <div className="contents lg:block lg:space-y-6">
            {isToday && (
              <div className="order-2">
                <NextSleepBanner now={now} schedule={latestSchedule} />
              </div>
            )}
            <div className="order-4">
              <PlanVsActual
                now={now}
                schedule={schedule}
                entries={entries ?? []}
                dayStartMs={dayView.dayStartMs}
                showNow={isToday}
              />
            </div>
            {isToday && (
              <div className="order-5">
                <CheckInCard last={latestCheckin} onSaved={setLatestCheckin} />
              </div>
            )}
          </div>
        </div>
      )}

      {dialogState.key > 0 && (
        <LogSleepDialog
          open={dialogState.open}
          prefill={dialogState.prefill}
          entry={dialogState.entry}
          openedAt={dialogState.openedAt}
          showNowButtons={isToday}
          onOpenChange={(open) =>
            setDialogState((previous) => (previous.open === open ? previous : { ...previous, open }))
          }
          onSaved={upsertEntry}
          onQueued={(entry) => {
            upsertEntry(entry);
            setSyncError(null);
            void getOutbox().then((pending) => setOutboxCount(pending.length));
          }}
        />
      )}
    </div>
  );
}
