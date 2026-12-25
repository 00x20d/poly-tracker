"use client";

import { formatClock, formatDuration } from "@/lib/date";
import { cn } from "@/lib/utils";
import { SLEEP_TYPES } from "./options";
import { TimeField } from "./TimeWheel";
import type { FormState } from "./types";

export function StepWindow({
  form,
  patch,
  startedAt,
  endedAt,
  durationMin,
  invalidTimes,
  asleep,
  efficiencyPct,
  awakeTouched,
  nowButtons,
  quickWakeUp,
  quickStartNow,
}: {
  form: FormState;
  patch: (changes: Partial<FormState>) => void;
  startedAt: number;
  endedAt: number | null;
  durationMin: number | null;
  invalidTimes: boolean;
  asleep: number | null;
  efficiencyPct: number | null;
  awakeTouched: boolean;
  nowButtons: boolean;
  quickWakeUp: () => void;
  quickStartNow: () => void;
}) {
  return (
    <>
      <div role="group" aria-label="Sleep type" className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {SLEEP_TYPES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={form.kind === option.value}
            onClick={() => {
              const nextKind = option.value;
              patch({
                kind: nextKind,
                ...(nextKind === "skipped" || form.timeTouched
                  ? {}
                  : { endMin: (form.startMin + (nextKind === "core" ? 90 : 25)) % 1440 }),
              });
            }}
            className={cn(
              "h-10 rounded-lg text-sm font-medium transition-colors",
              form.kind === option.value
                ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {form.kind === "skipped" ? (
        <p className="mt-4 rounded-xl bg-muted px-3 py-3 text-xs text-muted-foreground">
          No sleep recorded.
        </p>
      ) : (
        <div className="mt-5">
          <div className="flex items-center justify-center gap-2.5">
            <TimeField
              label="Start"
              minutes={form.startMin}
              onChange={(value) => patch({ timeTouched: true, startMin: value })}
              caption={formatClock(startedAt)}
            />
            <span className="text-sm text-muted-foreground" aria-hidden>
              →
            </span>
            <TimeField
              label="End"
              minutes={form.endMin}
              onChange={(value) => patch({ timeTouched: true, endMin: value })}
              caption={endedAt ? formatClock(endedAt) : "—"}
            />
          </div>

          <div className="mt-4 rounded-xl bg-muted/60 px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {efficiencyPct === null ? "Duration" : form.noSleep ? "Recorded" : "Time in bed"}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {invalidTimes ? "Check times" : formatDuration(durationMin)}
              </span>
            </div>
            {efficiencyPct !== null && awakeTouched && !invalidTimes && (
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">Asleep</span>
                <span className="text-sm font-semibold tabular-nums">
                  {form.noSleep ? "Didn't sleep · 0m" : `${formatDuration(asleep)} · ${efficiencyPct}%`}
                </span>
              </div>
            )}
            {invalidTimes && (
              <p className="mt-1 text-[11px] text-skipped">
                Check the start and end times — a sleep must be between 1 minute and 24 hours.
              </p>
            )}
          </div>

          {nowButtons && (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={quickWakeUp}
                className="h-10 flex-1 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted"
              >
                Just woke up
              </button>
              <button
                type="button"
                onClick={quickStartNow}
                className="h-10 flex-1 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted"
              >
                Starting now
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
