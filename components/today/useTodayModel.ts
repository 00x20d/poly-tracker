"use client";

import { useMemo } from "react";
import type { Entry, EntryInput } from "@/lib/types";
import { addDays } from "@/lib/date";
import { compareScheduleVersions, scheduleOn, summarizeDays } from "@/lib/sleep";
import { createEntry, deleteEntry } from "@/lib/api";
import { clearOutbox } from "@/lib/outbox";
import { LONG_TIMER_MS } from "./constants";
import { buildDayView } from "./data";
import type { SleepPrefill, SlotView } from "./types";
import type { TodayData } from "./useTodayData";

export function useTodayModel(data: TodayData) {
  const {
    entries,
    setEntries,
    scheduleState,
    setScheduleState,
    latestCheckin,
    setLatestCheckin,
    now,
    selectedDate,
    setSelectedDate,
    error,
    setError,
    busyKey,
    setBusyKey,
    sleepingSince,
    setSleepingSince,
    outboxCount,
    setOutboxCount,
    syncError,
    setSyncError,
    flushing,
    loadedWeek,
    dialogState,
    setDialogState,
    loadLatest,
    flushPending,
    todayStart,
    selectedDayStart,
    weekStart,
  } = data;

  const isToday = todayStart !== null && selectedDayStart !== null && selectedDayStart === todayStart;
  const versions = scheduleState.versions;
  const schedule = selectedDayStart === null ? null : scheduleOn(versions, selectedDayStart);
  const previousSchedule = selectedDayStart === null ? null : scheduleOn(versions, addDays(selectedDayStart, -1));
  const latestSchedule =
    versions.length > 0
      ? versions.reduce((latest, version) => (compareScheduleVersions(version, latest) >= 0 ? version : latest))
      : null;

  const dayView = useMemo(
    () =>
      now === null || selectedDayStart === null
        ? null
        : buildDayView({
            schedule,
            previousSchedule,
            entries: entries ?? [],
            dayStartMs: selectedDayStart,
            now,
          }),
    [schedule, previousSchedule, entries, now, selectedDayStart],
  );

  const weekSummary = useMemo(
    () => (weekStart === null || now === null ? [] : summarizeDays(entries ?? [], versions, now, weekStart, 7)),
    [entries, versions, now, weekStart],
  );

  const upsertEntry = (entry: Entry) => {
    setEntries((previous) => {
      const rows = previous ?? [];
      return (rows.some((row) => row.id === entry.id) ? rows.map((row) => (row.id === entry.id ? entry : row)) : [entry, ...rows]).sort(
        (a, b) => b.startedAt - a.startedAt,
      );
    });
  };

  const openLogDialog = (prefill: SleepPrefill | null, entry: Entry | null = null) => {
    setDialogState((previous) => ({
      open: true,
      entry,
      prefill,
      openedAt: Date.now(),
      key: previous.key + 1,
    }));
  };

  const createAndStore = async (input: EntryInput, keyToMark: string | null) => {
    setBusyKey(keyToMark);
    setError(null);
    try {
      const saved = await createEntry(input);
      upsertEntry(saved);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that.");
    } finally {
      setBusyKey(null);
    }
  };

  const undoSlot = async (slot: SlotView) => {
    if (!slot.entry) return;
    const id = slot.entry.id;
    setBusyKey(slot.key);
    setError(null);
    try {
      await deleteEntry(id);
      setEntries((previous) => (previous ?? []).filter((entry) => entry.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not undo that.");
    } finally {
      setBusyKey(null);
    }
  };

  const discardPending = async () => {
    await clearOutbox();
    setOutboxCount(0);
    setSyncError(null);
    setEntries((previous) => (previous ?? []).filter((entry) => !entry.pending));
    await loadLatest();
  };

  const hasSchedule = !!(schedule && schedule.blocks.length > 0);
  const noDataYet = entries !== null && entries.length === 0 && versions.length === 0;
  const recentEntries = isToday ? (entries?.slice(0, 8) ?? []) : (dayView?.entries ?? []);
  const oldTimer = sleepingSince !== null && now !== null && now - sleepingSince > LONG_TIMER_MS;
  const loading = now === null || entries === null || dayView === null;
  const weekLoading = (weekStart === null || loadedWeek !== weekStart) && (dayView?.entries.length ?? 0) === 0;

  return {
    entries,
    setEntries,
    scheduleState,
    setScheduleState,
    latestCheckin,
    setLatestCheckin,
    now,
    selectedDate,
    setSelectedDate,
    error,
    setError,
    busyKey,
    setBusyKey,
    sleepingSince,
    setSleepingSince,
    outboxCount,
    setOutboxCount,
    syncError,
    setSyncError,
    flushing,
    dialogState,
    setDialogState,
    loadLatest,
    flushPending,
    todayStart,
    selectedDayStart,
    weekStart,
    isToday,
    versions,
    schedule,
    previousSchedule,
    latestSchedule,
    dayView,
    weekSummary,
    upsertEntry,
    openLogDialog,
    createAndStore,
    undoSlot,
    discardPending,
    hasSchedule,
    noDataYet,
    recentEntries,
    oldTimer,
    loading,
    weekLoading,
  };
}

export type TodayModel = ReturnType<typeof useTodayModel>;
