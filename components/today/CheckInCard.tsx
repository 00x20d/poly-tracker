"use client";

import { useState } from "react";
import type { Checkin } from "@/lib/types";
import { formatClock, formatDayLabel } from "@/lib/date";
import { SCALES, ratingLabel } from "@/lib/ratings";
import { CheckinDialog } from "../CheckinDialog";

export function CheckInCard({ last, onSaved }: { last: Checkin | null; onSaved: (checkin: Checkin) => void }) {
  const [dialog, setDialog] = useState({ open: false, key: 0 });
  const labels =
    last === null
      ? ""
      : [
          ratingLabel(SCALES.energy, last.energy),
          ratingLabel(SCALES.sleepiness, last.drowsiness),
          ratingLabel(SCALES.mood, last.mood),
          ratingLabel(SCALES.focus, last.focus),
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <>
      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">Right now</h2>
          <p className="text-[11px] text-muted-foreground">
            {last === null ? "a quick check-in" : `${formatDayLabel(last.at)} · ${formatClock(last.at)}`}
          </p>
        </div>
        {last === null ? (
          <p className="mt-2 text-xs text-muted-foreground">Energy, sleepiness, mood and focus — one tap each.</p>
        ) : (
          <p className="mt-2 truncate text-sm" title={labels}>
            {labels || "Checked in"}
          </p>
        )}
        <button
          type="button"
          onClick={() => setDialog((previous) => ({ open: true, key: previous.key + 1 }))}
          className="mt-3 h-10 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
        >
          Check in
        </button>
      </section>

      {dialog.key > 0 && (
        <CheckinDialog
          open={dialog.open}
          checkin={null}
          onOpenChange={(open) => setDialog((previous) => (previous.open === open ? previous : { ...previous, open }))}
          onSaved={onSaved}
        />
      )}
    </>
  );
}
