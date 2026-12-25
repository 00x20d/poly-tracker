"use client";

import { formatDayLabel } from "@/lib/date";
import { AS_PLANNED_WINDOW_MS } from "./constants";
import { newEntryInput } from "./data";
import { CheckInCard } from "./CheckInCard";
import { NextSleepBanner } from "./NextSleepBanner";
import { PickSchedule } from "./PickSchedule";
import { PlanVsActual } from "./PlanVsActual";
import { RecentEntries } from "./RecentEntries";
import { TodaySlots } from "./TodaySlots";
import { TodayTotal } from "./TodayTotal";
import type { TodayModel } from "./useTodayModel";

export function TodayColumns({ model }: { model: TodayModel }) {
  const { now, dayView, entries } = model;
  if (now === null || dayView === null || entries === null) return null;
  const {
    isToday,
    hasSchedule,
    noDataYet,
    schedule,
    latestSchedule,
    busyKey,
    openLogDialog,
    createAndStore,
    undoSlot,
    setScheduleState,
    loadLatest,
    latestCheckin,
    setLatestCheckin,
    recentEntries,
  } = model;

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start lg:gap-x-6">
      <div className="contents lg:block lg:space-y-6">
        <div className="order-1">
          <TodayTotal
            entries={dayView.entries}
            slots={dayView.slots}
            title={isToday ? "Today so far" : formatDayLabel(dayView.dayStartMs)}
          />
        </div>

        <div className="order-3">
          {hasSchedule ? (
            <TodaySlots
              slots={dayView.slots}
              extras={dayView.extras}
              now={now}
              isToday={isToday}
              busyKey={busyKey}
              onLog={(slot) => {
                const end = Math.min(Date.now(), slot.end);
                openLogDialog({
                  kind: slot.kind,
                  start: slot.start,
                  end: end > slot.start ? end : slot.end,
                });
              }}
              onLogAsPlanned={(slot) =>
                void createAndStore(
                  newEntryInput(slot.kind, slot.start, { endedAt: slot.end, source: "planned" }),
                  `${slot.key}-planned`,
                )
              }
              asPlannedWindowMs={AS_PLANNED_WINDOW_MS}
              onSkip={(slot) =>
                void createAndStore(newEntryInput("skipped", slot.start, { source: "planned" }), slot.key)
              }
              onUndo={(slot) => void undoSlot(slot)}
              onEdit={(entry) => openLogDialog(null, entry)}
            />
          ) : noDataYet ? (
            <PickSchedule
              onSaved={(response) => {
                setScheduleState(response);
                void loadLatest();
              }}
            />
          ) : (
            <RecentEntries isToday={isToday} totalCount={entries.length} recentEntries={recentEntries} />
          )}
        </div>
      </div>

      <div className="contents lg:block lg:space-y-6">
        {isToday && (
          <div className="order-2">
            <NextSleepBanner now={now} schedule={latestSchedule} />
          </div>
        )}
        <div className="order-4">
          <PlanVsActual
            now={now}
            schedule={schedule}
            entries={entries}
            dayStartMs={dayView.dayStartMs}
            showNow={isToday}
          />
        </div>
        {isToday && (
          <div className="order-5">
            <CheckInCard last={latestCheckin} onSaved={setLatestCheckin} />
          </div>
        )}
      </div>
    </div>
  );
}
