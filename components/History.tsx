"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Trash2, WifiOff } from "lucide-react";
import { CheckinDialog } from "./CheckinDialog";
import { LogSleepDialog } from "./LogSleepDialog";
import {
  OFFLINE_READ_EVENT,
  deleteCheckin as deleteCheckinRequest,
  deleteEntry as deleteEntryRequest,
  fetchCheckins,
  fetchEntriesRange,
  fetchSchedule,
} from "@/lib/api";
import {
  addDays,
  dateInputValue,
  dayKey,
  formatClock,
  formatDayLabel,
  formatDuration,
  formatMonthYear,
  formatWeekRange,
  formatWeekday,
  parseDateKey,
  startOfWeek,
} from "@/lib/date";
import {
  getOutbox,
  mergeOutboxEntries,
} from "@/lib/outbox";
import { SCALES, ratingLabel } from "@/lib/ratings";
import { entryAsleep, summarizeDays } from "@/lib/sleep";
import type {
  Checkin,
  DailySummary,
  Entry,
  ScheduleVersion,
  SleepKind,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<SleepKind, string> = {
  core: "Core",
  nap: "Nap",
  skipped: "Skipped",
};

const KIND_DOT: Record<SleepKind, string> = {
  core: "bg-core",
  nap: "bg-nap",
  skipped: "bg-skipped",
};

const LONG_DATE = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  day: "numeric",
  month: "long",
});

interface WeekData {
  start: number;
  entries: Entry[];
  checkins: Checkin[];
  error: string | null;
}

function useOfflineState(): { offline: boolean; cachedAt: number | null } {
  const [state, setState] = useState<{ offline: boolean; cachedAt: number | null }>({
    offline: false,
    cachedAt: null,
  });

  useEffect(() => {
    const onRead = (event: Event) => {
      const at = (event as CustomEvent<number | null>).detail;
      setState(at === null ? { offline: false, cachedAt: null } : { offline: true, cachedAt: at });
    };
    const onOffline = () =>
      setState((previous) => (previous.offline ? previous : { offline: true, cachedAt: null }));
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

  return state;
}

function OfflineBanner() {
  const { offline, cachedAt } = useOfflineState();
  if (!offline) return null;

  const time =
    cachedAt === null
      ? null
      : new Date(cachedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <WifiOff className="size-3.5 shrink-0" aria-hidden />
      {time
        ? `Offline — showing what was synced at ${time}.`
        : "Offline — new saves stay on this device until you're back."}
    </p>
  );
}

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
  const hasNextWeek = weekStart < startOfWeek(todayDayStartMs);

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
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {formatWeekRange(weekStart)}
          </span>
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
            disabled={!hasNextWeek}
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
          const denominator =
            day.plannedMin > 0
              ? Math.max(day.plannedMin, day.totalMin, 1)
              : Math.max(480, day.totalMin, 1);
          const corePct = Math.min(100, Math.round((day.coreMin / denominator) * 100));
          const napPct = Math.min(100 - corePct, Math.round((day.napMin / denominator) * 100));
          const onlySkipped = day.totalMin === 0 && day.skipped > 0;
          const loggedLabel = day.totalMin > 0 ? formatDuration(day.totalMin) : "nothing logged";
          const planLabel = day.plannedMin > 0 ? ` of ${formatDuration(day.plannedMin)} planned` : "";

          return (
            <button
              type="button"
              key={day.key}
              onClick={() => onSelect(day.key)}
              disabled={future}
              aria-pressed={selected}
              aria-label={`${LONG_DATE.format(day.key)}: ${loggedLabel}${planLabel}${
                day.skipped > 0 ? `, ${day.skipped} skipped` : ""
              }`}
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
                {onlySkipped && <span className="absolute inset-0 bg-skipped/60" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function entryDetail(entry: Entry): string {
  const parts: string[] = [];
  const asleep = entryAsleep(entry);

  if (entry.kind !== "skipped" && asleep === 0) {
    parts.push("didn't sleep");
  } else if (asleep !== null && entry.durationMin !== null && asleep !== entry.durationMin) {
    const percent =
      entry.durationMin <= 0 ? null : Math.min(1, asleep / entry.durationMin);
    parts.push(
      `asleep ${formatDuration(asleep)}${percent === null ? "" : ` (${Math.round(percent * 100)}%)`}`,
    );
  }

  const quality = ratingLabel(SCALES.sleepQuality, entry.quality);
  if (quality) parts.push(quality);
  const energy = ratingLabel(SCALES.energy, entry.energyAfter);
  if (energy) parts.push(energy);
  const ease = ratingLabel(SCALES.easeOfSleep, entry.easeOfSleep);
  if (ease) parts.push(ease);
  if (entry.caffeineMg !== null) parts.push(`${entry.caffeineMg}mg caffeine`);
  if (entry.notes) parts.push(entry.notes);

  return parts.join(" · ");
}

function hasOverlap(entries: Entry[]): boolean {
  const sleeps = entries
    .filter((entry) => entry.kind !== "skipped" && entry.endedAt !== null)
    .sort((a, b) => a.startedAt - b.startedAt);
  for (let index = 1; index < sleeps.length; index += 1) {
    const previousEnd = sleeps[index - 1].endedAt;
    if (previousEnd !== null && sleeps[index].startedAt < previousEnd) return true;
  }
  return false;
}

function CheckinList({
  checkins,
  busyId,
  onEdit,
  onDelete,
}: {
  checkins: Checkin[];
  busyId: string | null;
  onEdit: (checkin: Checkin) => void;
  onDelete: (checkin: Checkin) => void;
}) {
  if (checkins.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Check-ins</h2>
        <p className="text-xs text-muted-foreground">{checkins.length} recorded</p>
      </div>
      <ul className="space-y-2">
        {checkins.map((checkin) => {
          const ratings = [
            ratingLabel(SCALES.energy, checkin.energy),
            ratingLabel(SCALES.sleepiness, checkin.drowsiness),
            ratingLabel(SCALES.mood, checkin.mood),
            ratingLabel(SCALES.focus, checkin.focus),
          ]
            .filter((label): label is string => Boolean(label))
            .join(" · ");
          const fullText = [ratings, checkin.note].filter(Boolean).join(" · ");

          return (
            <li
              key={checkin.id}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card px-3.5 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium tabular-nums">{formatClock(checkin.at)}</p>
                <p className="truncate text-xs text-muted-foreground" title={fullText}>
                  {ratings}
                  {checkin.note ? `${ratings ? " · " : ""}${checkin.note}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(checkin)}
                  aria-label={`Edit check-in at ${formatClock(checkin.at)}`}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(checkin)}
                  disabled={busyId === checkin.id}
                  aria-label={`Delete check-in at ${formatClock(checkin.at)}`}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-skipped/10 hover:text-skipped disabled:opacity-60"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function History({ focusDay = null }: { focusDay?: string | null }) {
  const [selectedDay, setSelectedDay] = useState<number | null>(() =>
    focusDay === null ? null : parseDateKey(focusDay),
  );
  const [now, setNow] = useState<number | null>(null);
  const [weekData, setWeekData] = useState<WeekData | null>(null);
  const [versions, setVersions] = useState<ScheduleVersion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyEntryId, setBusyEntryId] = useState<string | null>(null);
  const [busyCheckinId, setBusyCheckinId] = useState<string | null>(null);
  const [entryDialog, setEntryDialog] = useState<{
    open: boolean;
    entry: Entry | null;
    openedAt: number;
    key: number;
  }>({ open: false, entry: null, openedAt: 0, key: 0 });
  const [checkinDialog, setCheckinDialog] = useState<{
    open: boolean;
    checkin: Checkin | null;
    key: number;
  }>({ open: false, checkin: null, key: 0 });

  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetchSchedule();
        if (active) setVersions(response.versions);
      } catch {
        // The week still works without a schedule; planned values stay empty.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const todayStart = now === null ? null : dayKey(now);
  const dayStart = selectedDay ?? todayStart;
  const weekStart = dayStart === null ? null : startOfWeek(dayStart);

  useEffect(() => {
    if (weekStart === null) return;
    let active = true;

    (async () => {
      const weekEnd = addDays(weekStart, 7);
      let entries: Entry[] = [];
      let checkins: Checkin[] = [];
      let loadError: string | null = null;

      try {
        const [remoteEntries, outbox] = await Promise.all([
          fetchEntriesRange(weekStart, weekEnd, 500),
          getOutbox(),
        ]);
        entries = mergeOutboxEntries(remoteEntries, outbox).filter(
          (entry) => entry.startedAt >= weekStart && entry.startedAt < weekEnd,
        );
      } catch (caught) {
        loadError = caught instanceof Error ? caught.message : "Could not load this week.";
        const outbox = await getOutbox();
        entries = mergeOutboxEntries([], outbox).filter(
          (entry) => entry.startedAt >= weekStart && entry.startedAt < weekEnd,
        );
      }

      try {
        checkins = (await fetchCheckins(200, weekStart)).filter((checkin) => checkin.at < weekEnd);
      } catch {
        checkins = [];
      }

      if (active) {
        setWeekData({ start: weekStart, entries, checkins, error: loadError });
      }
    })();

    return () => {
      active = false;
    };
  }, [weekStart]);

  const currentWeek = weekData !== null && weekData.start === weekStart ? weekData : null;
  const shownError = error ?? currentWeek?.error ?? null;

  const removeEntry = async (id: string) => {
    setBusyEntryId(id);
    setError(null);
    try {
      await deleteEntryRequest(id);
      setWeekData((previous) =>
        previous
          ? { ...previous, entries: previous.entries.filter((entry) => entry.id !== id) }
          : previous,
      );
      setConfirmDeleteId(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete that entry.");
    } finally {
      setBusyEntryId(null);
    }
  };

  const removeCheckin = async (checkin: Checkin) => {
    setBusyCheckinId(checkin.id);
    setError(null);
    try {
      await deleteCheckinRequest(checkin.id);
      setWeekData((previous) =>
        previous
          ? {
              ...previous,
              checkins: previous.checkins.filter((row) => row.id !== checkin.id),
            }
          : previous,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete that check-in.");
    } finally {
      setBusyCheckinId(null);
    }
  };

  if (now === null || todayStart === null || dayStart === null || weekStart === null) {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-28 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  const days = summarizeDays(currentWeek?.entries ?? [], versions, now, weekStart, 7);
  const selectedSummary = days.find((day) => day.key === dayStart) ?? null;
  const dayEntries = (currentWeek?.entries ?? [])
    .filter((entry) => dayKey(entry.startedAt) === dayStart)
    .sort((a, b) => a.startedAt - b.startedAt);
  const dayCheckins = (currentWeek?.checkins ?? []).filter(
    (checkin) => checkin.at >= dayStart && checkin.at < addDays(dayStart, 1),
  );

  const updateEntry = (saved: Entry) => {
    setWeekData((previous) =>
      previous
        ? {
            ...previous,
            entries: previous.entries.map((entry) => (entry.id === saved.id ? saved : entry)),
          }
        : previous,
    );
  };

  const updateCheckin = (saved: Checkin) => {
    setWeekData((previous) =>
      previous
        ? {
            ...previous,
            checkins: previous.checkins.map((checkin) =>
              checkin.id === saved.id ? saved : checkin,
            ),
          }
        : previous,
    );
  };

  return (
    <div className="space-y-6">
      <OfflineBanner />
      {shownError && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {shownError}
        </p>
      )}

      <WeekStrip
        selectedDayStartMs={dayStart}
        todayDayStartMs={todayStart}
        days={days}
        onSelect={(next) => {
          setError(null);
          setSelectedDay(next);
        }}
      />

      {currentWeek === null ? (
        <div className="space-y-2" aria-busy="true">
          <div className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      ) : (
        <>
          <section className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-semibold">{formatDayLabel(dayStart)}</h2>
              <p className="text-xs tabular-nums text-muted-foreground">
                {formatDuration(selectedSummary?.totalMin ?? 0)}
                {(selectedSummary?.coreMin ?? 0) > 0 &&
                  (selectedSummary?.napMin ?? 0) > 0 &&
                  ` · ${formatDuration(selectedSummary?.coreMin ?? 0)} core`}
                {(selectedSummary?.skipped ?? 0) > 0 &&
                  ` · ${selectedSummary?.skipped} skipped`}
              </p>
            </div>

            {hasOverlap(dayEntries) && (
              <p className="text-[11px] text-skipped">
                Two sleeps overlap, so both count towards the day.
              </p>
            )}

            {dayEntries.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
                Nothing logged on this day.
              </p>
            ) : (
              <ul className="space-y-2">
                {dayEntries.map((entry) => {
                  const details = entryDetail(entry);
                  const subline = [
                    details || formatDuration(entry.durationMin),
                    entry.pending ? "waiting to sync" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <li
                      key={entry.id}
                      className="flex items-start gap-3 rounded-2xl border border-border bg-card px-3.5 py-3"
                    >
                      <span
                        className={cn("mt-1.5 size-2 shrink-0 rounded-full", KIND_DOT[entry.kind])}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {KIND_LABEL[entry.kind]}
                          {entry.kind !== "skipped" && entry.endedAt !== null && (
                            <span className="font-normal text-muted-foreground">
                              {` · ${formatClock(entry.startedAt)}–${formatClock(entry.endedAt)}`}
                            </span>
                          )}
                          {entry.kind === "skipped" && (
                            <span className="font-normal text-muted-foreground">
                              {` · ${formatClock(entry.startedAt)}`}
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{subline}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <span className="mr-1 text-sm font-medium tabular-nums">
                          {formatDuration(entry.durationMin)}
                        </span>
                        {entry.pending ? null : confirmDeleteId === entry.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void removeEntry(entry.id)}
                              disabled={busyEntryId === entry.id}
                              className="h-8 rounded-lg bg-skipped px-2.5 text-xs font-semibold text-white disabled:opacity-60"
                            >
                              {busyEntryId === entry.id ? "Deleting…" : "Delete"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-8 rounded-lg border border-border px-2.5 text-xs"
                            >
                              Keep
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEntryDialog((previous) => ({
                                  open: true,
                                  entry,
                                  openedAt: Date.now(),
                                  key: previous.key + 1,
                                }));
                              }}
                              aria-label={`Edit ${KIND_LABEL[entry.kind].toLowerCase()} at ${formatClock(entry.startedAt)}`}
                              className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <Pencil className="size-4" aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(entry.id)}
                              aria-label={`Delete ${KIND_LABEL[entry.kind].toLowerCase()} at ${formatClock(entry.startedAt)}`}
                              className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-skipped/10 hover:text-skipped"
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <CheckinList
            checkins={dayCheckins}
            busyId={busyCheckinId}
            onEdit={(checkin) => {
              setCheckinDialog((previous) => ({
                open: true,
                checkin,
                key: previous.key + 1,
              }));
            }}
            onDelete={(checkin) => void removeCheckin(checkin)}
          />
        </>
      )}

      {entryDialog.key > 0 && entryDialog.entry !== null && (
        <LogSleepDialog
          key={entryDialog.key}
          open={entryDialog.open}
          entry={entryDialog.entry}
          openedAt={entryDialog.openedAt}
          onOpenChange={(open: boolean) =>
            setEntryDialog((previous) =>
              previous.open === open ? previous : { ...previous, open },
            )
          }
          onSaved={updateEntry}
          onQueued={updateEntry}
        />
      )}

      {checkinDialog.key > 0 && (
        <CheckinDialog
          key={checkinDialog.key}
          open={checkinDialog.open}
          checkin={checkinDialog.checkin}
          onOpenChange={(open: boolean) =>
            setCheckinDialog((previous) =>
              previous.open === open ? previous : { ...previous, open },
            )
          }
          onSaved={updateCheckin}
        />
      )}
    </div>
  );
}

export default History;
