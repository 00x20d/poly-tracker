"use client";

import type { Entry } from "@/lib/types";
import { formatDuration } from "@/lib/date";
import { entryAsleep } from "@/lib/sleep";
import type { SlotView } from "./types";

export function TodayTotal({ entries, slots, title }: { entries: Entry[]; slots: SlotView[]; title: string }) {
  const asleep = entries.reduce((sum, entry) => sum + (entryAsleep(entry) ?? 0), 0);
  const carriedAsleep = slots
    .filter((slot) => slot.carried && slot.entry && slot.entry.kind !== "skipped")
    .reduce((sum, slot) => sum + (slot.entry ? (entryAsleep(slot.entry) ?? 0) : 0), 0);
  const inBed = entries.reduce((sum, entry) => sum + (entry.durationMin ?? 0), 0);
  const ownSlots = slots.filter((slot) => !slot.carried);
  const planned = ownSlots.reduce((sum, slot) => sum + slot.durationMin, 0);
  const done = ownSlots.filter((slot) => slot.state === "done").length;
  const skipped = ownSlots.filter((slot) => slot.state === "skipped").length;
  // The plan is time in bed, so compare it with logged time in bed, not asleep time.
  const progress = planned > 0 ? Math.min(100, Math.round((inBed / planned) * 100)) : 0;

  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{title}</p>
          <p className="mt-1 text-2xl font-semibold leading-tight tabular-nums">{formatDuration(asleep)}</p>
          <p className="text-xs text-muted-foreground">
            {planned > 0
              ? `${formatDuration(inBed)} in bed of ${formatDuration(planned)} planned`
              : inBed > 0
                ? `${formatDuration(inBed)} in bed · no schedule yet`
                : "no schedule yet"}
          </p>
          {carriedAsleep > 0 && (
            <p className="text-[11px] text-muted-foreground">
              {formatDuration(carriedAsleep)} from last night, counted yesterday
            </p>
          )}
        </div>
        <p className="shrink-0 text-right text-xs text-muted-foreground">
          {done} of {ownSlots.length} sleeps
          {skipped > 0 && (
            <>
              <br />
              {skipped} skipped
            </>
          )}
        </p>
      </div>
      {planned > 0 && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-core transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
    </section>
  );
}
