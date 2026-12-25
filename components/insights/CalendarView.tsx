"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { fetchEntriesRange } from "@/lib/api";
import {
  addDays,
  dayKey,
  formatDuration,
  formatMonthYear,
  formatWeekRange,
  startOfMonth,
  startOfWeek,
} from "@/lib/date";
import { summarizeDays } from "@/lib/sleep";
import type { ScheduleVersion } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MonthDay, WEEKDAY_INITIALS, WeekDay } from "./CalendarDays";
import type { CalendarRangeData } from "./types";

export function CalendarView({
  versions,
  now,
  onOpenDay,
}: {
  versions: ScheduleVersion[];
  now: number;
  onOpenDay: (dayStartMs: number) => void;
}) {
  const [mode, setMode] = useState<"week" | "month">("month");
  const [anchor, setAnchor] = useState(() => startOfMonth(now));
  const [loaded, setLoaded] = useState<CalendarRangeData | null>(null);

  const range = useMemo(() => {
    if (mode === "week") return { start: startOfWeek(anchor), days: 7 };
    const start = startOfMonth(anchor);
    const year = new Date(start).getFullYear();
    const month = new Date(start).getMonth();
    return { start, days: new Date(year, month + 1, 0).getDate() };
  }, [mode, anchor]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const entries = await fetchEntriesRange(range.start, addDays(range.start, range.days), 500);
        if (active) setLoaded({ start: range.start, entries, error: null });
      } catch (error) {
        if (!active) return;
        setLoaded({
          start: range.start,
          entries: [],
          error: error instanceof Error ? error.message : "Could not load this range.",
        });
      }
    })();
    return () => {
      active = false;
    };
  }, [range.start, range.days]);

  const todayKeyMs = dayKey(now);
  const canGoNext = anchor < (mode === "week" ? startOfWeek(now) : startOfMonth(now));
  const current = loaded && loaded.start === range.start ? loaded : null;
  const error = current?.error ?? null;
  const summaries = current
    ? summarizeDays(current.entries, versions, now, range.start, range.days)
    : null;

  const step = (offset: number) => {
    setAnchor((previous) => {
      if (mode === "week") return addDays(startOfWeek(previous), 7 * offset);
      const date = new Date(previous);
      return new Date(date.getFullYear(), date.getMonth() + offset, 1).getTime();
    });
  };

  const title = mode === "month" ? formatMonthYear(anchor) : formatWeekRange(range.start);
  // Count days with real sleep, not skipped-only days.
  const activeDays = summaries?.filter((day) => day.logged > 0) ?? [];
  const loggedTotal = activeDays.reduce((sum, day) => sum + day.totalMin, 0);
  const leading = mode === "month" ? (new Date(range.start).getDay() + 6) % 7 : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-xs">
          {(["week", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMode(value);
                setAnchor(value === "week" ? startOfWeek(now) : startOfMonth(now));
              }}
              aria-pressed={mode === value}
              className={cn(
                "h-7 rounded-md px-3 font-medium capitalize transition-colors",
                mode === value
                  ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                  : "text-muted-foreground",
              )}
            >
              {value}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label={mode === "week" ? "Previous week" : "Previous month"}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="min-w-0 truncate px-1 text-xs font-medium tabular-nums">{title}</span>
          <button
            type="button"
            onClick={() => step(1)}
            disabled={!canGoNext}
            aria-label={mode === "week" ? "Next week" : "Next month"}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}

      {summaries === null ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted/60" aria-busy="true" />
      ) : mode === "month" ? (
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAY_INITIALS.map((weekday) => (
            <span
              key={weekday}
              className="pb-0.5 text-center text-[10px] uppercase tracking-[0.08em] text-muted-foreground"
            >
              {weekday}
            </span>
          ))}
          {Array.from({ length: leading }, (_, index) => (
            <span key={`lead-${index}`} aria-hidden />
          ))}
          {summaries.map((day) => (
            <MonthDay
              key={day.key}
              day={day}
              todayKeyMs={todayKeyMs}
              onOpen={() => onOpenDay(day.key)}
            />
          ))}
        </div>
      ) : (
        <ul className="space-y-1.5 py-1">
          {summaries.map((day) => (
            <WeekDay
              key={day.key}
              day={day}
              todayKeyMs={todayKeyMs}
              onOpen={() => onOpenDay(day.key)}
            />
          ))}
        </ul>
      )}

      <p className="text-[11px] text-muted-foreground">
        {activeDays.length === 0
          ? "No logs in this range"
          : `${formatDuration(loggedTotal)} over ${activeDays.length} ${activeDays.length === 1 ? "day" : "days"}`}
        {" · tap a day to fix it in History"}
      </p>
    </div>
  );
}
