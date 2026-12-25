"use client";

import { useState } from "react";
import { CheckinDialog } from "./CheckinDialog";
import { LogSleepDialog } from "./LogSleepDialog";
import { DayEntries } from "./history/DayEntries";
import { OfflineBanner } from "./history/OfflineBanner";
import { WeekStrip } from "./history/WeekStrip";
import { useHistoryData } from "./history/useHistoryData";
import type { Checkin, Entry } from "@/lib/types";

export function History({ focusDay = null }: { focusDay?: string | null }) {
  const data = useHistoryData(focusDay);
  const [entryDialog, setEntryDialog] = useState<{
    open: boolean;
    entry: Entry | null;
    openedAt: number;
    key: number;
  }>({ open: false, entry: null, openedAt: 0, key: 0 });
  const [checkinDialog, setCheckinDialog] = useState<{
    open: boolean;
    checkin: Checkin | null;
    key: number;
  }>({ open: false, checkin: null, key: 0 });

  if (!data.ready) {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-28 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <OfflineBanner />
      {data.shownError && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {data.shownError}
        </p>
      )}

      <WeekStrip
        selectedDayStartMs={data.dayStart}
        todayDayStartMs={data.todayStart}
        days={data.days}
        onSelect={(next) => {
          data.setError(null);
          data.setSelectedDay(next);
        }}
      />

      {data.currentWeek === null ? (
        <div className="space-y-2" aria-busy="true">
          <div className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      ) : (
        <DayEntries
          dayStart={data.dayStart}
          selectedHeader={data.selectedHeader}
          dayEntries={data.dayEntries}
          dayCheckins={data.dayCheckins}
          confirmDeleteId={data.confirmDeleteId}
          busyEntryId={data.busyEntryId}
          busyCheckinId={data.busyCheckinId}
          onConfirmDelete={data.setConfirmDeleteId}
          onCancelDelete={() => data.setConfirmDeleteId(null)}
          onDeleteEntry={(id) => void data.removeEntry(id)}
          onEditEntry={(entry) =>
            setEntryDialog((previous) => ({
              open: true,
              entry,
              openedAt: Date.now(),
              key: previous.key + 1,
            }))
          }
          onEditCheckin={(checkin) =>
            setCheckinDialog((previous) => ({
              open: true,
              checkin,
              key: previous.key + 1,
            }))
          }
          onDeleteCheckin={(checkin) => void data.removeCheckin(checkin)}
        />
      )}

      {entryDialog.key > 0 && entryDialog.entry !== null && (
        <LogSleepDialog
          key={entryDialog.key}
          open={entryDialog.open}
          entry={entryDialog.entry}
          openedAt={entryDialog.openedAt}
          onOpenChange={(open: boolean) =>
            setEntryDialog((previous) =>
              previous.open === open ? previous : { ...previous, open },
            )
          }
          onSaved={data.updateEntry}
          onQueued={data.updateEntry}
        />
      )}

      {checkinDialog.key > 0 && (
        <CheckinDialog
          key={checkinDialog.key}
          open={checkinDialog.open}
          checkin={checkinDialog.checkin}
          onOpenChange={(open: boolean) =>
            setCheckinDialog((previous) =>
              previous.open === open ? previous : { ...previous, open },
            )
          }
          onSaved={data.updateCheckin}
        />
      )}
    </div>
  );
}

export default History;
