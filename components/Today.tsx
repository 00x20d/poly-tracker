"use client";

import { dateInputValue } from "@/lib/date";
import { getOutbox } from "@/lib/outbox";
import { LogSleepDialog } from "./LogSleepDialog";
import { PageHeader } from "./today/BuildingBlocks";
import { SLEEPING_KEY } from "./today/constants";
import { OfflineBanner } from "./today/OfflineBanner";
import { OutboxBanner } from "./today/OutboxBanner";
import { TodayActions } from "./today/TodayActions";
import { TodayColumns } from "./today/TodayColumns";
import { useTodayData } from "./today/useTodayData";
import { useTodayModel } from "./today/useTodayModel";
import { WeekStrip } from "./today/WeekStrip";

export default function Today() {
  const data = useTodayData();
  const model = useTodayModel(data);
  const {
    setSelectedDate,
    error,
    sleepingSince,
    setSleepingSince,
    outboxCount,
    setSyncError,
    flushing,
    dialogState,
    setDialogState,
    flushPending,
    todayStart,
    selectedDayStart,
    weekStart,
    isToday,
    weekSummary,
    openLogDialog,
    upsertEntry,
    discardPending,
    oldTimer,
    loading,
    weekLoading,
    setOutboxCount,
  } = model;

  const onWakeLog = (since: number) => {
    window.localStorage.removeItem(SLEEPING_KEY);
    setSleepingSince(null);
    openLogDialog({ kind: "nap", start: since, end: Date.now() });
  };

  const onDiscardTimer = () => {
    window.localStorage.removeItem(SLEEPING_KEY);
    setSleepingSince(null);
  };

  const onStartSleep = () => {
    const startedAt = Date.now();
    window.localStorage.setItem(SLEEPING_KEY, String(startedAt));
    setSleepingSince(startedAt);
  };

  const onLogOtherDay = () => {
    if (isToday || selectedDayStart === null) {
      openLogDialog(null);
      return;
    }
    const end = selectedDayStart + 21_600_000;
    openLogDialog({ kind: "nap", start: end - 1_800_000, end });
  };

  return (
    <div className="space-y-6">
      <PageHeader label="Today" />
      <OfflineBanner />

      {todayStart !== null && selectedDayStart !== null && weekStart !== null && (
        <WeekStrip
          selectedDayStartMs={selectedDayStart}
          todayDayStartMs={todayStart}
          days={weekSummary}
          onSelect={(day) => setSelectedDate(day === todayStart ? null : dateInputValue(day))}
        />
      )}

      <TodayActions
        isToday={isToday}
        sleepingSince={sleepingSince}
        oldTimer={oldTimer}
        onWakeLog={onWakeLog}
        onDiscardTimer={onDiscardTimer}
        onLogSleep={() => openLogDialog(null)}
        onStartSleep={onStartSleep}
        onLogOtherDay={onLogOtherDay}
      />

      <OutboxBanner
        outboxCount={outboxCount}
        syncError={model.syncError}
        flushing={flushing}
        onDiscard={() => void discardPending()}
        onRetry={() => void flushPending()}
      />

      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}

      {loading || weekLoading ? (
        <div className="space-y-2" aria-busy="true">
          <div className="h-24 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-16 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-44 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      ) : (
        <TodayColumns model={model} />
      )}

      {dialogState.key > 0 && (
        <LogSleepDialog
          open={dialogState.open}
          prefill={dialogState.prefill}
          entry={dialogState.entry}
          openedAt={dialogState.openedAt}
          showNowButtons={isToday}
          onOpenChange={(open) =>
            setDialogState((previous) => (previous.open === open ? previous : { ...previous, open }))
          }
          onSaved={upsertEntry}
          onQueued={(entry) => {
            upsertEntry(entry);
            setSyncError(null);
            void getOutbox().then((pending) => setOutboxCount(pending.length));
          }}
        />
      )}
    </div>
  );
}
