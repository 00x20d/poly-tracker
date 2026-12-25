"use client";

import { formatDayMonth, formatDuration, formatWeekday } from "@/lib/date";
import { dayHasLog } from "@/lib/sleep";
import type { DailySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export const WEEKDAY_INITIALS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function dayScale(day: DailySummary): number {
  return Math.max(day.plannedMin > 0 ? day.plannedMin : 480, day.totalMin, 1);
}

function percentOf(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}

export function MonthDay({
  day,
  todayKeyMs,
  onOpen,
}: {
  day: DailySummary;
  todayKeyMs: number;
  onOpen: () => void;
}) {
  const future = day.key > todayKeyMs;
  const hasLog = dayHasLog(day);
  const onlySkipped = day.logged === 0 && day.skipped > 0;
  const percent = onlySkipped ? 100 : percentOf(day.totalMin, dayScale(day));
  const summary = onlySkipped
    ? "skipped"
    : hasLog
      ? `${formatDuration(day.totalMin)}${day.skipped > 0 ? `, ${day.skipped} skipped` : ""}`
      : "no log";

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={future}
      title={future ? undefined : `Open ${formatDayMonth(day.key)} in History`}
      aria-label={`${formatDayMonth(day.key)}: ${future ? "upcoming" : `${summary}. Open in History`}`}
      className={cn(
        "flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border text-[11px] tabular-nums transition-colors",
        day.key === todayKeyMs
          ? "border-primary/50 bg-card hover:bg-muted/60"
          : "border-border/70 bg-card hover:bg-muted/60",
        !hasLog && "text-muted-foreground",
        !hasLog && !future && day.key !== todayKeyMs && "border-dashed",
        future && "opacity-40 hover:bg-card",
      )}
    >
      <span>{new Date(day.key).getDate()}</span>
      <span className="h-1 w-6 overflow-hidden rounded-full bg-muted">
        <span
          className={cn("block h-full rounded-full", onlySkipped ? "bg-skipped" : "bg-core")}
          style={{ width: `${percent}%` }}
        />
      </span>
    </button>
  );
}

export function WeekDay({
  day,
  todayKeyMs,
  onOpen,
}: {
  day: DailySummary;
  todayKeyMs: number;
  onOpen: () => void;
}) {
  const scale = dayScale(day);
  const corePercent = percentOf(day.coreMin, scale);
  const napPercent = Math.min(100 - corePercent, percentOf(day.napMin, scale));
  const future = day.key > todayKeyMs;
  const hasLog = dayHasLog(day);
  const onlySkipped = day.logged === 0 && day.skipped > 0;
  const summary = onlySkipped
    ? "skipped"
    : hasLog
      ? `${formatDuration(day.totalMin)}${day.skipped > 0 ? `, ${day.skipped} skipped` : ""}`
      : "no log";

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        disabled={future}
        title={future ? undefined : `Open ${formatDayMonth(day.key)} in History`}
        aria-label={`${formatDayMonth(day.key)}: ${future ? "upcoming" : `${summary}. Open in History`}`}
        className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left transition-colors hover:bg-muted/60 disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <span className="w-9 shrink-0 text-[10px] tabular-nums text-muted-foreground">
          {formatWeekday(day.key)}
        </span>
        <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
          {onlySkipped ? (
            <span className="h-full w-full bg-skipped/70" />
          ) : (
            <>
              {corePercent > 0 && (
                <span className="h-full bg-core" style={{ width: `${corePercent}%` }} />
              )}
              {napPercent > 0 && (
                <span className="h-full bg-nap" style={{ width: `${napPercent}%` }} />
              )}
            </>
          )}
        </div>
        <span className="w-12 shrink-0 text-right text-[11px] tabular-nums">
          {!hasLog ? "—" : onlySkipped ? "Skipped" : formatDuration(day.totalMin)}
        </span>
        <span className="w-8 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
          {hasLog && day.plannedSlots > 0 ? `${day.keptSlots}/${day.plannedSlots}` : ""}
        </span>
      </button>
    </li>
  );
}
