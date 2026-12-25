"use client";

import { Pencil, Trash2 } from "lucide-react";
import { formatClock } from "@/lib/date";
import { SCALES, ratingLabel } from "@/lib/ratings";
import type { Checkin } from "@/lib/types";

export function CheckinList({
  checkins,
  busyId,
  onEdit,
  onDelete,
}: {
  checkins: Checkin[];
  busyId: string | null;
  onEdit: (checkin: Checkin) => void;
  onDelete: (checkin: Checkin) => void;
}) {
  if (checkins.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Check-ins</h2>
        <p className="text-xs text-muted-foreground">{checkins.length} recorded</p>
      </div>
      <ul className="space-y-2">
        {checkins.map((checkin) => {
          const ratings = [
            ratingLabel(SCALES.energy, checkin.energy),
            ratingLabel(SCALES.sleepiness, checkin.drowsiness),
            ratingLabel(SCALES.mood, checkin.mood),
            ratingLabel(SCALES.focus, checkin.focus),
          ]
            .filter((label): label is string => Boolean(label))
            .join(" · ");
          const fullText = [ratings, checkin.note].filter(Boolean).join(" · ");

          return (
            <li
              key={checkin.id}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card px-3.5 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium tabular-nums">{formatClock(checkin.at)}</p>
                <p className="truncate text-xs text-muted-foreground" title={fullText}>
                  {ratings}
                  {checkin.note ? `${ratings ? " · " : ""}${checkin.note}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(checkin)}
                  aria-label={`Edit check-in at ${formatClock(checkin.at)}`}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(checkin)}
                  disabled={busyId === checkin.id}
                  aria-label={`Delete check-in at ${formatClock(checkin.at)}`}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-skipped/10 hover:text-skipped disabled:opacity-60"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
