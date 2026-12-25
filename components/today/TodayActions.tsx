"use client";

import { Moon, Plus } from "lucide-react";
import { formatClock } from "@/lib/date";

export function TodayActions({
  isToday,
  sleepingSince,
  oldTimer,
  onWakeLog,
  onDiscardTimer,
  onLogSleep,
  onStartSleep,
  onLogOtherDay,
}: {
  isToday: boolean;
  sleepingSince: number | null;
  oldTimer: boolean;
  onWakeLog: (since: number) => void;
  onDiscardTimer: () => void;
  onLogSleep: () => void;
  onStartSleep: () => void;
  onLogOtherDay: () => void;
}) {
  if (isToday) {
    return sleepingSince !== null ? (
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
            onClick={() => onWakeLog(sleepingSince)}
            className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
          >
            I&apos;m awake — log it
          </button>
          {oldTimer && (
            <button
              type="button"
              onClick={onDiscardTimer}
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
          onClick={onLogSleep}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
        >
          <Plus className="size-4" aria-hidden />
          Log sleep
        </button>
        <button
          type="button"
          onClick={onStartSleep}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted"
        >
          <Moon className="size-4" aria-hidden />
          Going to sleep
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onLogOtherDay}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
    >
      <Plus className="size-4" aria-hidden />
      Log sleep on this day
    </button>
  );
}
