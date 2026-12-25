"use client";

import type { Entry, ScheduleVersion } from "@/lib/types";
import { formatDuration, formatMinutes } from "@/lib/date";
import { totalBlocks } from "@/lib/sleep";
import { cn } from "@/lib/utils";
import { barPosition } from "./data";

export function PlanVsActual({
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
