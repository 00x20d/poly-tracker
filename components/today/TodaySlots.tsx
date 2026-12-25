"use client";

import { Pencil } from "lucide-react";
import type { Entry } from "@/lib/types";
import { formatClock, formatDuration, formatMinutes, formatUntil, minutesOfDay } from "@/lib/date";
import { entryAsleep } from "@/lib/sleep";
import { cn } from "@/lib/utils";
import { AS_PLANNED_WINDOW_MS, KIND_DOT, STATUS_CLASS, STATUS_LABEL } from "./constants";
import { SlotExtras } from "./SlotExtras";
import type { SlotView } from "./types";

function slotSubtitle(slot: SlotView, now: number, isToday: boolean): string | null {
  if (slot.state === "done" && slot.entry) {
    if (slot.entry.kind === "skipped") return null;
    const parts: string[] = [];
    if (slot.entry.endedAt !== null) {
      parts.push(`${formatClock(slot.entry.startedAt)}–${formatClock(slot.entry.endedAt)}`);
    }
    const asleep = entryAsleep(slot.entry);
    parts.push(asleep === 0 ? "didn't sleep" : `asleep ${formatDuration(asleep)}`);
    if (slot.driftMin !== null) {
      const drift = slot.driftMin;
      parts.push(drift === 0 ? "on time" : drift > 0 ? `${drift}m late` : `${-drift}m early`);
    }
    if (slot.carried) parts.push("counted yesterday");
    if (slot.entry.pending) parts.push("waiting to sync");
    return parts.join(" · ");
  }
  if (slot.carried) return "Log it when you wake";
  if (slot.state === "skipped" || slot.state === "missed") return null;
  if (slot.state === "open") return "Log it when you wake";
  if (isToday) return `In ${formatUntil(slot.start - now)}`;
  return null;
}

export function TodaySlots({
  slots,
  extras,
  now,
  isToday,
  busyKey,
  onLog,
  onLogAsPlanned,
  asPlannedWindowMs,
  onSkip,
  onUndo,
  onEdit,
}: {
  slots: SlotView[];
  extras: Entry[];
  now: number;
  isToday: boolean;
  busyKey: string | null;
  onLog: (slot: SlotView) => void;
  onLogAsPlanned?: (slot: SlotView) => void;
  asPlannedWindowMs?: number;
  onSkip: (slot: SlotView) => void;
  onUndo: (slot: SlotView) => void;
  onEdit: (entry: Entry) => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">{isToday ? "Today's sleeps" : "This day's sleeps"}</h2>
      </div>

      <ul className="space-y-2">
        {slots.map((slot) => {
          const busy = busyKey === slot.key;
          const startMin = minutesOfDay(slot.start);
          const subtitle = slotSubtitle(slot, now, isToday);
          const canLogAsPlanned =
            !!onLogAsPlanned &&
            !slot.carried &&
            slot.state === "missed" &&
            now - slot.end <= (asPlannedWindowMs ?? AS_PLANNED_WINDOW_MS);

          return (
            <li
              key={slot.key}
              className={cn(
                "rounded-2xl border bg-card px-3.5 py-3",
                slot.state === "open" ? "border-primary/35" : "border-border",
              )}
            >
              <div className="flex items-start gap-3">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", KIND_DOT[slot.kind])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {slot.carried ? `${slot.label} (last night)` : slot.label}
                    <span className="font-normal text-muted-foreground">
                      {" · "}
                      {formatMinutes(startMin)}–{formatMinutes(startMin + slot.durationMin)}
                    </span>
                  </p>
                  {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    STATUS_CLASS[slot.state],
                  )}
                >
                  {STATUS_LABEL[slot.state]}
                </span>
              </div>

              {(slot.state === "open" || slot.state === "missed") && (
                <div className="mt-2 flex flex-wrap gap-2 pl-5">
                  {canLogAsPlanned && onLogAsPlanned && (
                    <button
                      type="button"
                      onClick={() => onLogAsPlanned(slot)}
                      disabled={busy}
                      aria-label={`Log ${slot.label} as planned`}
                      className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60"
                    >
                      {busy ? "Saving…" : "As planned"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onLog(slot)}
                    disabled={busy}
                    className={cn(
                      "h-8 rounded-lg px-3 text-xs font-semibold disabled:opacity-60",
                      canLogAsPlanned
                        ? "border border-border text-foreground"
                        : "bg-primary text-primary-foreground",
                    )}
                  >
                    Log it
                  </button>
                  <button
                    type="button"
                    onClick={() => onSkip(slot)}
                    disabled={busy}
                    className="h-8 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
                  >
                    {busy ? "Saving…" : "Skip"}
                  </button>
                </div>
              )}

              {slot.state === "upcoming" && (
                <div className="mt-2 pl-5">
                  <button
                    type="button"
                    onClick={() => onSkip(slot)}
                    disabled={busy}
                    className="h-8 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
                  >
                    {busy ? "Saving…" : "Skip"}
                  </button>
                </div>
              )}

              {slot.state === "skipped" && (
                <div className="mt-2 pl-5">
                  <button
                    type="button"
                    onClick={() => onUndo(slot)}
                    disabled={busy}
                    className="h-8 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
                  >
                    {busy ? "Undoing…" : "Undo skip"}
                  </button>
                </div>
              )}

              {slot.state === "done" && slot.entry && (
                <div className="mt-2 pl-5">
                  <button
                    type="button"
                    onClick={() => onEdit(slot.entry as Entry)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Pencil className="size-3" aria-hidden />
                    Edit
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <SlotExtras extras={extras} isToday={isToday} onEdit={onEdit} />
    </section>
  );
}
