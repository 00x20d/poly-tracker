"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays,
  dateInputValue,
  formatDuration,
  formatMonthYear,
  formatWeekRange,
  formatWeekday,
  parseDateKey,
  startOfWeek,
} from "@/lib/date";
import { dayHasLog } from "@/lib/sleep";
import type { DailySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const LONG_DATE = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  day: "numeric",
  month: "long",
});

export function WeekStrip({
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
          const onlySkipped = day.logged === 0 && day.skipped > 0;
          const hasLog = dayHasLog(day);
          const loggedLabel = future
            ? "upcoming"
            : onlySkipped
              ? "skipped"
              : hasLog
                ? formatDuration(day.totalMin)
                : "no log";
          const planLabel =
            day.plannedMin > 0 && !future ? ` of ${formatDuration(day.plannedMin)} planned` : "";

          return (
            <button
              type="button"
              key={day.key}
              onClick={() => onSelect(day.key)}
              disabled={future}
              aria-pressed={selected}
              aria-label={
                future
                  ? `${LONG_DATE.format(day.key)}: upcoming`
                  : `${LONG_DATE.format(day.key)}: ${loggedLabel}${planLabel}${
                      day.skipped > 0 && !onlySkipped ? `, ${day.skipped} skipped` : ""
                    }`
              }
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
                  !hasLog && !isToday && "text-muted-foreground",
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
