"use client";

import { formatDayLabel } from "@/lib/date";
import type { Checkin, Entry } from "@/lib/types";
import { CheckinList } from "./CheckinList";
import { EntryRow } from "./EntryRow";
import { hasOverlap } from "./helpers";

export function DayEntries({
  dayStart,
  selectedHeader,
  dayEntries,
  dayCheckins,
  confirmDeleteId,
  busyEntryId,
  busyCheckinId,
  onConfirmDelete,
  onCancelDelete,
  onDeleteEntry,
  onEditEntry,
  onEditCheckin,
  onDeleteCheckin,
}: {
  dayStart: number;
  selectedHeader: string;
  dayEntries: Entry[];
  dayCheckins: Checkin[];
  confirmDeleteId: string | null;
  busyEntryId: string | null;
  busyCheckinId: string | null;
  onConfirmDelete: (id: string) => void;
  onCancelDelete: () => void;
  onDeleteEntry: (id: string) => void;
  onEditEntry: (entry: Entry) => void;
  onEditCheckin: (checkin: Checkin) => void;
  onDeleteCheckin: (checkin: Checkin) => void;
}) {
  return (
    <>
      <section className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold">{formatDayLabel(dayStart)}</h2>
          <p className="text-xs tabular-nums text-muted-foreground">{selectedHeader}</p>
        </div>

        {hasOverlap(dayEntries) && (
          <p className="text-[11px] text-skipped">
            Two sleeps overlap, so both count towards the day.
          </p>
        )}

        {dayEntries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-3 py-8 text-center text-sm text-muted-foreground">
            No sleep logged on this day.
          </p>
        ) : (
          <ul className="space-y-2">
            {dayEntries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                confirmDelete={confirmDeleteId === entry.id}
                busy={busyEntryId === entry.id}
                onConfirmDelete={() => onConfirmDelete(entry.id)}
                onCancelDelete={onCancelDelete}
                onDelete={() => onDeleteEntry(entry.id)}
                onEdit={() => onEditEntry(entry)}
              />
            ))}
          </ul>
        )}
      </section>

      <CheckinList
        checkins={dayCheckins}
        busyId={busyCheckinId}
        onEdit={onEditCheckin}
        onDelete={onDeleteCheckin}
      />
    </>
  );
}
