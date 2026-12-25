"use client";

import { Moon } from "lucide-react";
import type { Entry } from "@/lib/types";
import { formatClock, formatDayLabel, formatDuration } from "@/lib/date";
import { SCALES, ratingLabel } from "@/lib/ratings";
import { cn } from "@/lib/utils";
import { EmptyState } from "./BuildingBlocks";
import { KIND_DOT, KIND_LABEL } from "./constants";

export function RecentEntries({
  isToday,
  totalCount,
  recentEntries,
}: {
  isToday: boolean;
  totalCount: number;
  recentEntries: Entry[];
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">{isToday ? "Recent entries" : "Entries"}</h2>
        {totalCount > 0 && <span className="text-xs text-muted-foreground">{totalCount} total</span>}
      </div>
      {recentEntries.length === 0 ? (
        <EmptyState Icon={Moon} title="Nothing logged yet" />
      ) : (
        <ul className="space-y-2">
          {recentEntries.map((entry) => {
            const kind = KIND_LABEL[entry.kind];
            return (
              <li
                key={entry.id}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3"
              >
                <span className={cn("size-2 shrink-0 rounded-full", KIND_DOT[entry.kind])} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {kind}
                    {entry.kind !== "skipped" && entry.endedAt !== null && (
                      <span className="font-normal text-muted-foreground">
                        {" · "}
                        {formatClock(entry.startedAt)}–{formatClock(entry.endedAt)}
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {entry.pending ? "waiting to sync" : formatDayLabel(entry.startedAt)}
                    {entry.notes ? ` · ${entry.notes}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium tabular-nums">{formatDuration(entry.durationMin)}</p>
                  {entry.quality !== null && (
                    <p className="text-xs text-muted-foreground">
                      {ratingLabel(SCALES.sleepQuality, entry.quality)}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
