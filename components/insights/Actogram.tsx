"use client";

import { dayKey, formatDuration, formatMinutes } from "@/lib/date";
import { dayHasLog } from "@/lib/sleep";
import type { DailySummary, Entry } from "@/lib/types";
import { cn } from "@/lib/utils";

function barPosition(startMin: number, durationMin: number): { left: string; width: string } {
  const left = ((((Math.round(startMin) % 1440) + 1440) % 1440) / 1440) * 100;
  const width = Math.max((Math.max(durationMin, 8) / 1440) * 100, 0.9);
  return { left: `${left}%`, width: `${Math.min(width, 100 - left)}%` };
}

export function Actogram({ days, entries }: { days: DailySummary[]; entries: Entry[] }) {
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
          const hasLog = dayHasLog(day);
          return (
            <div key={day.key} className="flex items-center gap-2">
              <span className="w-12 shrink-0 text-[10px] tabular-nums text-muted-foreground">
                {new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric" }).format(day.key)}
              </span>
              <div className="relative h-3.5 flex-1 rounded-[3px] bg-muted/60">
                {!hasLog && (
                  <span className="absolute inset-y-0 left-1.5 flex items-center text-[9px] leading-none text-muted-foreground">
                    no log
                  </span>
                )}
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
