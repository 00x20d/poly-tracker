"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { fetchCheckins, fetchEntries, fetchEntriesRange, fetchSchedule } from "@/lib/api";
import {
  addDays,
  dayKey,
  formatDayMonth,
  formatDuration,
  formatMinutes,
  formatMonthYear,
  formatWeekRange,
  formatWeekday,
  pad2,
  startOfMonth,
  startOfWeek,
} from "@/lib/date";
import { average, entryAsleep, summarizeDays } from "@/lib/sleep";
import type { Checkin, DailySummary, Entry, ScheduleVersion, SleepKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const CHART_TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--card-foreground)",
} as const;

const AXIS_TICK = { fontSize: 10, fill: "var(--muted-foreground)" } as const;

/* -------------------------------------------------------------------------- */
/*                                   Charts                                   */
/* -------------------------------------------------------------------------- */

interface EnergyPoint {
  id: string;
  hours: number;
  energy: number;
}

function EnergyAfterChart({ core, nap }: { core: EnergyPoint[]; nap: EnergyPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 10, right: 10, bottom: 4, left: -22 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="hours"
          name="Sleep"
          unit="h"
          domain={[0, "dataMax"]}
          tickCount={4}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <YAxis
          type="number"
          dataKey="energy"
          name="Energy after"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          width={34}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <ZAxis range={[60, 60]} />
        <Tooltip cursor={{ strokeDasharray: "3 3", stroke: "var(--border)" }} contentStyle={CHART_TOOLTIP_STYLE} />
        <Scatter name="Core" data={core} fill="var(--core)" />
        <Scatter name="Nap" data={nap} fill="var(--nap)" />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

interface CaffeinePoint {
  id: string;
  caffeineMg: number;
  onsetMin: number;
  kind: SleepKind;
}

function CaffeineChart({ core, nap }: { core: CaffeinePoint[]; nap: CaffeinePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 10, right: 8, bottom: 0, left: -22 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="caffeineMg"
          name="Caffeine"
          unit="mg"
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <YAxis
          type="number"
          dataKey="onsetMin"
          name="Fell asleep"
          unit="m"
          width={44}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip
          cursor={{ strokeDasharray: "3 3" }}
          formatter={(value, name) => [
            `${String(value)}${name === "Caffeine" ? "mg" : "m"}`,
            String(name),
          ]}
          contentStyle={CHART_TOOLTIP_STYLE}
        />
        <Scatter name="Core" data={core} fill="var(--core)" stroke="var(--card)" strokeWidth={1} />
        <Scatter name="Nap" data={nap} fill="var(--nap)" stroke="var(--card)" strokeWidth={1} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

interface AlertnessPoint {
  id: string;
  hour: number;
  alertness: number;
}

function AlertnessChart({ points }: { points: AlertnessPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 10, right: 10, bottom: 4, left: -22 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="hour"
          name="Time"
          domain={[0, 24]}
          ticks={[0, 6, 12, 18, 24]}
          tickFormatter={(value: number) => `${pad2(value % 24)}:00`}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <YAxis
          type="number"
          dataKey="alertness"
          name="Alertness"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          width={34}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <ZAxis range={[60, 60]} />
        <Tooltip cursor={{ strokeDasharray: "3 3", stroke: "var(--border)" }} contentStyle={CHART_TOOLTIP_STYLE} />
        <Scatter name="Alertness" data={points} fill="var(--core)" />
      </ScatterChart>
    </ResponsiveContainer>
  );
}

function SleepPerDayChart({ days }: { days: DailySummary[] }) {
  const data = days.map((day) => ({
    day: new Date(day.key).getDate(),
    core: Math.round((day.coreMin / 60) * 10) / 10,
    nap: Math.round((day.napMin / 60) * 10) / 10,
    planned: day.plannedMin > 0 ? Math.round((day.plannedMin / 60) * 10) / 10 : null,
  }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 10, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          tick={AXIS_TICK}
        />
        <YAxis
          width={40}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          tickFormatter={(value: number) => `${value}h`}
        />
        <Tooltip
          cursor={{ fill: "var(--muted)" }}
          labelFormatter={(label) => `Day ${String(label)}`}
          contentStyle={CHART_TOOLTIP_STYLE}
        />
        <Bar dataKey="core" name="Core" stackId="sleep" fill="var(--core)" />
        <Bar dataKey="nap" name="Nap" stackId="sleep" fill="var(--nap)" radius={[3, 3, 0, 0]} />
        <Line
          type="stepAfter"
          dataKey="planned"
          name="Planned"
          stroke="var(--muted-foreground)"
          strokeDasharray="4 4"
          strokeWidth={1}
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

const balanceDayFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

function SleepBalanceChart({ days }: { days: DailySummary[] }) {
  let running = 0;
  const data = days
    .map((day) => {
      if (day.plannedMin > 0 && (day.logged > 0 || day.skipped > 0)) {
        running += day.plannedMin - day.totalMin;
      }
      return { key: day.key, debtHours: Math.round((running / 60) * 10) / 10 };
    })
    .map((day) => ({ day: balanceDayFormat.format(day.key), hours: day.debtHours }));

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          tick={AXIS_TICK}
        />
        <YAxis
          width={40}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          tickFormatter={(value: number) => `${value}h`}
        />
        <Tooltip
          labelFormatter={(label) => String(label)}
          formatter={(value) => {
            const hours = Number(value);
            return [
              hours === 0
                ? "on plan"
                : hours > 0
                  ? `${Math.abs(hours)}h behind plan`
                  : `${Math.abs(hours)}h ahead of plan`,
              "Sleep balance",
            ];
          }}
          contentStyle={CHART_TOOLTIP_STYLE}
        />
        <ReferenceLine y={0} stroke="var(--border)" strokeWidth={1} />
        <Line
          type="monotone"
          dataKey="hours"
          name="Debt"
          stroke="var(--primary)"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Small UI helpers                              */
/* -------------------------------------------------------------------------- */

function EmptyCard({
  Icon,
  title,
  body,
}: {
  Icon: typeof Activity;
  title: string;
  body?: string;
}) {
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

const RANGES = [
  { id: "7", label: "7d", days: 7 },
  { id: "14", label: "14d", days: 14 },
  { id: "30", label: "30d", days: 30 },
  { id: "all", label: "All", days: 0 },
] as const;

type RangeId = (typeof RANGES)[number]["id"];

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-3.5 py-3">
      <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums leading-tight">{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ChartCard({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      <div className="rounded-2xl border border-border bg-card p-3 [&_*]:outline-none">{children}</div>
    </section>
  );
}

function Legend({ items }: { items: { label: string; className: string }[] }) {
  return (
    <ul className="mt-1 flex items-center gap-4 text-[11px] text-muted-foreground">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", item.className)} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Calendar                                  */
/* -------------------------------------------------------------------------- */

const WEEKDAY_INITIALS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function dayScale(day: DailySummary): number {
  return Math.max(day.plannedMin > 0 ? day.plannedMin : 480, day.totalMin, 1);
}

function percentOf(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((value / total) * 100));
}

function MonthDay({
  day,
  todayKeyMs,
  onOpen,
}: {
  day: DailySummary;
  todayKeyMs: number;
  onOpen: () => void;
}) {
  const future = day.key > todayKeyMs;
  const empty = day.totalMin === 0 && day.skipped === 0;
  const percent = percentOf(day.totalMin, dayScale(day));

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={future}
      title={future ? undefined : `Open ${formatDayMonth(day.key)} in History`}
      aria-label={`${formatDayMonth(day.key)}: ${empty ? "nothing logged" : formatDuration(day.totalMin)}. Open in History`}
      className={cn(
        "flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border text-[11px] tabular-nums transition-colors",
        day.key === todayKeyMs
          ? "border-primary/50 bg-card hover:bg-muted/60"
          : "border-border/70 bg-card hover:bg-muted/60",
        future && "opacity-40 hover:bg-card",
        empty && "text-muted-foreground",
      )}
    >
      <span>{new Date(day.key).getDate()}</span>
      <span className="h-1 w-6 overflow-hidden rounded-full bg-muted">
        <span
          className={cn(
            "block h-full rounded-full",
            day.logged === 0 && day.skipped > 0 ? "bg-skipped" : "bg-core",
          )}
          style={{ width: `${percent}%` }}
        />
      </span>
    </button>
  );
}

function WeekDay({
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

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        disabled={future}
        title={future ? undefined : `Open ${formatDayMonth(day.key)} in History`}
        aria-label={`${formatDayMonth(day.key)}: ${day.totalMin > 0 ? formatDuration(day.totalMin) : "nothing logged"}. Open in History`}
        className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left transition-colors hover:bg-muted/60 disabled:opacity-40 disabled:hover:bg-transparent"
      >
        <span className="w-9 shrink-0 text-[10px] tabular-nums text-muted-foreground">
          {formatWeekday(day.key)}
        </span>
        <div className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
          {corePercent > 0 && (
            <span className="h-full bg-core" style={{ width: `${corePercent}%` }} />
          )}
          {napPercent > 0 && (
            <span className="h-full bg-nap" style={{ width: `${napPercent}%` }} />
          )}
        </div>
        <span className="w-12 shrink-0 text-right text-[11px] tabular-nums">
          {day.totalMin > 0 ? formatDuration(day.totalMin) : "—"}
        </span>
        <span className="w-8 shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
          {day.plannedSlots > 0 ? `${day.keptSlots}/${day.plannedSlots}` : ""}
        </span>
      </button>
    </li>
  );
}

interface CalendarRangeData {
  start: number;
  entries: Entry[];
  error: string | null;
}

function CalendarView({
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
  const activeDays = summaries?.filter((day) => day.logged > 0 || day.skipped > 0) ?? [];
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
          ? "Nothing logged in this range"
          : `${formatDuration(loggedTotal)} over ${activeDays.length} ${activeDays.length === 1 ? "day" : "days"}`}
        {" · tap a day to fix it in History"}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Actogram                                  */
/* -------------------------------------------------------------------------- */

function barPosition(startMin: number, durationMin: number): { left: string; width: string } {
  const left = ((((Math.round(startMin) % 1440) + 1440) % 1440) / 1440) * 100;
  const width = Math.max((Math.max(durationMin, 8) / 1440) * 100, 0.9);
  return { left: `${left}%`, width: `${Math.min(width, 100 - left)}%` };
}

function Actogram({ days, entries }: { days: DailySummary[]; entries: Entry[] }) {
  const grouped = new Map<number, Entry[]>();
  for (const entry of entries) {
    const key = dayKey(entry.startedAt);
    const list = grouped.get(key);
    if (list) list.push(entry);
    else grouped.set(key, [entry]);
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="space-y-1">
        {days.map((day) => {
          const dayEntries = grouped.get(day.key) ?? [];
          return (
            <div key={day.key} className="flex items-center gap-2">
              <span className="w-12 shrink-0 text-[10px] tabular-nums text-muted-foreground">
                {new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric" }).format(day.key)}
              </span>
              <div className="relative h-3.5 flex-1 rounded-[3px] bg-muted/60">
                {dayEntries.map((entry) => {
                  const start = (entry.startedAt - day.key) / 60_000;
                  const duration =
                    entry.endedAt === null
                      ? 0
                      : Math.round((entry.endedAt - entry.startedAt) / 60_000);
                  const pastMidnight = start + duration > 1440;
                  return (
                    <span
                      key={entry.id}
                      title={`${entry.kind} ${formatMinutes(start)}–${formatMinutes(start + duration)}${
                        duration > 0 ? ` · ${formatDuration(duration)}` : ""
                      }${pastMidnight ? " (continues past midnight)" : ""}`}
                      className={cn(
                        "absolute inset-y-0 rounded-[2px]",
                        entry.kind === "core" && "bg-core",
                        entry.kind === "nap" && "bg-nap",
                        entry.kind === "skipped" && "bg-skipped/70",
                      )}
                      style={barPosition(start, duration)}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="relative mt-1 ml-14 h-4">
        {[0, 360, 720, 1080, 1440].map((minute) => (
          <span
            key={minute}
            className="absolute -translate-x-1/2 text-[10px] tabular-nums text-muted-foreground"
            style={{ left: `${(minute / 1440) * 100}%` }}
          >
            {formatMinutes(minute)}
          </span>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Insights page                               */
/* -------------------------------------------------------------------------- */

export function Insights({ onOpenDay }: { onOpenDay: (dayStartMs: number) => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [checkins, setCheckins] = useState<Checkin[] | null>(null);
  const [versions, setVersions] = useState<ScheduleVersion[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const [rangeId, setRangeId] = useState<RangeId>("14");
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const loadedEntries = await fetchEntries(500);
        if (active) setEntries(loadedEntries);
      } catch (error) {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : "Could not load your entries.");
        setEntries([]);
      }
      try {
        const schedule = await fetchSchedule();
        if (active) setVersions(schedule.versions);
      } catch {
        // The charts still work without a schedule.
      }
      try {
        const loadedCheckins = await fetchCheckins(500);
        if (active) setCheckins(loadedCheckins);
      } catch {
        if (active) setCheckins([]);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (loadError) {
    return (
      <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
        {loadError}
      </p>
    );
  }

  if (entries === null || checkins === null || now === null) {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-56 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-56 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  if (entries.length === 0) {
    return <EmptyCard Icon={Activity} title="Nothing to chart yet" body="Log a few sleeps and this fills in." />;
  }

  const todayStart = dayKey(now);
  const oldestDay = entries.reduce(
    (earliest, entry) => Math.min(earliest, dayKey(entry.startedAt)),
    todayStart,
  );
  const allDays = Math.min(400, Math.max(1, Math.round((todayStart - oldestDay) / 86_400_000) + 1));
  const selected = RANGES.find((range) => range.id === rangeId) ?? RANGES[1];
  const dayCount = selected.id === "all" ? Math.max(7, allDays) : selected.days;
  const startDay = addDays(todayStart, -(dayCount - 1));
  const days = summarizeDays(entries, versions, now, startDay, dayCount);

  // Energy after sleep uses every rated sleep, not only the selected window.
  const energy: { core: EnergyPoint[]; nap: EnergyPoint[] } = { core: [], nap: [] };
  for (const entry of entries) {
    if (entry.kind === "skipped") continue;
    const asleep = entryAsleep(entry);
    if (asleep === null || entry.energyAfter === null) continue;
    const point: EnergyPoint = {
      id: entry.id,
      hours: Math.round((asleep / 60) * 10) / 10,
      energy: entry.energyAfter,
    };
    if (entry.kind === "core") energy.core.push(point);
    else energy.nap.push(point);
  }

  const trackedDays = days.filter((day) => day.logged > 0 || day.skipped > 0);
  const totalSleepValues = trackedDays.map((day) => day.totalMin);
  const qualityValues = trackedDays
    .map((day) => day.avgQuality)
    .filter((value): value is number => value !== null);
  const plannedSlots = trackedDays.reduce((sum, day) => sum + day.plannedSlots, 0);
  const keptSlots = trackedDays.reduce((sum, day) => sum + day.keptSlots, 0);
  const tibTotal = trackedDays.reduce((sum, day) => sum + day.tibMin, 0);
  const asleepTotal = trackedDays.reduce((sum, day) => sum + day.totalMin, 0);

  const latestDayKey = days[days.length - 1]?.key;
  const balanceDays = days
    .filter((day) => day.key !== latestDayKey)
    .filter((day) => day.plannedMin > 0 && (day.logged > 0 || day.skipped > 0));
  const sleepDebtMin =
    balanceDays.length === 0
      ? null
      : balanceDays.reduce((sum, day) => sum + (day.plannedMin - day.totalMin), 0);

  const metrics = {
    trackedDays: trackedDays.length,
    avgSleepMin: average(totalSleepValues),
    avgQuality: average(qualityValues),
    avgEfficiency: tibTotal > 0 ? Math.min(1, asleepTotal / tibTotal) : null,
    sleepDebtMin,
    adherencePct: plannedSlots > 0 ? Math.min(100, Math.round((keptSlots / plannedSlots) * 100)) : null,
  };

  const daysWithSleep = days.filter((day) => day.totalMin > 0).length;
  const hasPlan = versions.some((version) => version.blocks.length > 0);
  const completedBalanceDays = days
    .filter((day) => day.key !== latestDayKey)
    .filter((day) => day.logged > 0 || day.skipped > 0).length;

  const windowStart = days[0]?.key ?? 0;
  const windowEntries = entries.filter((entry) => entry.startedAt >= windowStart);
  const nonSkippedWindow = windowEntries.filter((entry) => entry.kind !== "skipped");
  const onsetCount = nonSkippedWindow.filter((entry) => entry.onsetMin !== null).length;

  const longestAwake = (() => {
    const sleeps = windowEntries
      .filter((entry) => entry.kind !== "skipped" && entry.endedAt !== null)
      .sort((a, b) => a.startedAt - b.startedAt);
    let longest = 0;
    let hasGap = false;
    for (let index = 1; index < sleeps.length; index += 1) {
      const previousEnd = sleeps[index - 1].endedAt;
      if (previousEnd === null || previousEnd === undefined) continue;
      const gap = sleeps[index].startedAt - previousEnd;
      if (gap > 0) {
        hasGap = true;
        longest = Math.max(longest, gap);
      }
    }
    return hasGap ? longest : null;
  })();

  const caffeine: { core: CaffeinePoint[]; nap: CaffeinePoint[] } = { core: [], nap: [] };
  for (const entry of windowEntries) {
    if (entry.kind === "skipped" || entry.caffeineMg === null || entry.onsetMin === null) continue;
    const point: CaffeinePoint = {
      id: entry.id,
      caffeineMg: entry.caffeineMg,
      onsetMin: entry.onsetMin,
      kind: entry.kind,
    };
    if (entry.kind === "core") caffeine.core.push(point);
    else caffeine.nap.push(point);
  }

  const alertness: AlertnessPoint[] = checkins
    .filter((checkin) => checkin.at >= windowStart)
    .filter((checkin) => checkin.drowsiness !== null)
    .map((checkin) => {
      const date = new Date(checkin.at);
      return {
        id: checkin.id,
        hour: Math.round((date.getHours() + date.getMinutes() / 60) * 10) / 10,
        alertness: 6 - (checkin.drowsiness as number),
      };
    });
  const avgAlertness =
    alertness.length > 0
      ? alertness.reduce((sum, point) => sum + point.alertness, 0) / alertness.length
      : null;

  const rangeLabel =
    selected.id === "all"
      ? `all ${allDays} ${allDays === 1 ? "day" : "days"}`
      : `last ${dayCount} days`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 text-xs">
        {RANGES.map((range) => (
          <button
            key={range.id}
            type="button"
            onClick={() => setRangeId(range.id)}
            aria-pressed={rangeId === range.id}
            className={cn(
              "h-8 rounded-md font-medium transition-colors",
              rangeId === range.id
                ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground",
            )}
          >
            {range.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <StatCard
          label="Avg TST"
          value={metrics.avgSleepMin === null ? "—" : formatDuration(Math.round(metrics.avgSleepMin))}
          hint={
            nonSkippedWindow.length > 0 && onsetCount < nonSkippedWindow.length
              ? `onset on ${onsetCount}/${nonSkippedWindow.length}`
              : undefined
          }
        />
        <StatCard
          label="Sleep balance"
          value={
            metrics.sleepDebtMin === null ? "—" : formatDuration(Math.round(Math.abs(metrics.sleepDebtMin)))
          }
          hint={
            metrics.sleepDebtMin === null
              ? undefined
              : metrics.sleepDebtMin === 0
                ? "on plan"
                : metrics.sleepDebtMin > 0
                  ? "behind plan"
                  : "ahead of plan"
          }
        />
        <StatCard
          label="Adherence"
          value={metrics.adherencePct === null ? "—" : `${metrics.adherencePct}%`}
          hint={hasPlan ? undefined : "set a schedule"}
        />
        <StatCard
          label="Alertness"
          value={avgAlertness === null ? "—" : `${avgAlertness.toFixed(1)}/5`}
          hint={alertness.length === 0 ? "check in on Today" : undefined}
        />
        <StatCard
          label="Quality"
          value={metrics.avgQuality === null ? "—" : `${metrics.avgQuality.toFixed(1)}/5`}
        />
        <StatCard
          label="Longest awake"
          value={longestAwake === null ? "—" : formatDuration(Math.round(longestAwake / 60_000))}
        />
      </div>

      <div className="lg:columns-2 lg:gap-6 [&>section]:mb-6 [&>section]:break-inside-avoid [&>section:last-child]:mb-0">
        <ChartCard title="Sleep per day" note={hasPlan ? `dashed = planned · ${rangeLabel}` : rangeLabel}>
          {daysWithSleep === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No sleep logged in this window.</p>
          ) : (
            <div className="h-48">
              <SleepPerDayChart days={days} />
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Sleep balance over time"
          note={hasPlan ? `planned − logged · ${rangeLabel}` : "set a schedule"}
        >
          {completedBalanceDays !== 0 && hasPlan ? (
            <>
              <div className="h-48">
                <SleepBalanceChart days={days.filter((day) => day.key !== latestDayKey)} />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Each completed day with a plan: planned sleep − sleep you logged. Below the line means less than
                planned.
              </p>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {hasPlan ? "No completed days logged in this window." : "Pick a schedule in Settings."}
            </p>
          )}
        </ChartCard>

        <ChartCard title="Calendar">
          <CalendarView versions={versions} now={now} onOpenDay={onOpenDay} />
        </ChartCard>

        <ChartCard title="Actogram">
          <Actogram days={days} entries={entries} />
        </ChartCard>

        <ChartCard title="Alertness">
          {alertness.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Check in on Today to see this.</p>
          ) : (
            <div className="h-52">
              <AlertnessChart points={alertness} />
            </div>
          )}
        </ChartCard>

        <ChartCard title="Caffeine vs falling asleep">
          {caffeine.core.length + caffeine.nap.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Log caffeine and time to fall asleep to see this.
            </p>
          ) : (
            <>
              <div className="h-52">
                <CaffeineChart core={caffeine.core} nap={caffeine.nap} />
              </div>
              <Legend
                items={[
                  { label: "Core", className: "bg-core" },
                  { label: "Nap", className: "bg-nap" },
                ]}
              />
            </>
          )}
        </ChartCard>

        <ChartCard title="Energy after sleep">
          {energy.core.length + energy.nap.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Add an “Energy after” rating to see this.
            </p>
          ) : (
            <>
              <div className="h-52">
                <EnergyAfterChart core={energy.core} nap={energy.nap} />
              </div>
              <Legend
                items={[
                  { label: "Core", className: "bg-core" },
                  { label: "Nap", className: "bg-nap" },
                ]}
              />
            </>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

export default Insights;
