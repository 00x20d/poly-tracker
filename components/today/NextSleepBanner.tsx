"use client";

import { Clock, Moon } from "lucide-react";
import type { ScheduleVersion } from "@/lib/types";
import { formatDuration, formatMinutes, formatUntil } from "@/lib/date";
import { nextSleep } from "./data";

export function NextSleepBanner({ now, schedule }: { now: number; schedule: ScheduleVersion | null }) {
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
