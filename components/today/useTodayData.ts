"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { Checkin, Entry, ScheduleResponse } from "@/lib/types";
import { addDays, dayKey, parseDateKey, startOfWeek } from "@/lib/date";
import {
  createEntry,
  fetchCheckins,
  fetchEntries,
  fetchEntriesRange,
  fetchSchedule,
  isOfflineError,
} from "@/lib/api";
import { flushOutbox, getOutbox, mergeOutboxEntries } from "@/lib/outbox";
import { SLEEPING_KEY } from "./constants";
import { mergeEntryLists } from "./data";
import type { SleepPrefill } from "./types";

export interface TodayDialogState {
  open: boolean;
  entry: Entry | null;
  prefill: SleepPrefill | null;
  openedAt: number;
  key: number;
}

export interface TodayData {
  entries: Entry[] | null;
  setEntries: Dispatch<SetStateAction<Entry[] | null>>;
  scheduleState: ScheduleResponse;
  setScheduleState: Dispatch<SetStateAction<ScheduleResponse>>;
  latestCheckin: Checkin | null;
  setLatestCheckin: Dispatch<SetStateAction<Checkin | null>>;
  now: number | null;
  selectedDate: string | null;
  setSelectedDate: Dispatch<SetStateAction<string | null>>;
  error: string | null;
  setError: Dispatch<SetStateAction<string | null>>;
  busyKey: string | null;
  setBusyKey: Dispatch<SetStateAction<string | null>>;
  sleepingSince: number | null;
  setSleepingSince: Dispatch<SetStateAction<number | null>>;
  outboxCount: number;
  setOutboxCount: Dispatch<SetStateAction<number>>;
  syncError: string | null;
  setSyncError: Dispatch<SetStateAction<string | null>>;
  flushing: boolean;
  loadedWeek: number | null;
  dialogState: TodayDialogState;
  setDialogState: Dispatch<SetStateAction<TodayDialogState>>;
  loadLatest: () => Promise<void>;
  flushPending: () => Promise<void>;
  todayStart: number | null;
  selectedDayStart: number | null;
  weekStart: number | null;
}

export function useTodayData(): TodayData {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [scheduleState, setScheduleState] = useState<ScheduleResponse>({ schedule: null, versions: [] });
  const [latestCheckin, setLatestCheckin] = useState<Checkin | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [sleepingSince, setSleepingSince] = useState<number | null>(null);
  const [outboxCount, setOutboxCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [flushing, setFlushing] = useState(false);
  const [loadedWeek, setLoadedWeek] = useState<number | null>(null);
  const flushingRef = useRef(false);

  const [dialogState, setDialogState] = useState<TodayDialogState>({
    open: false,
    entry: null,
    prefill: null,
    openedAt: 0,
    key: 0,
  });

  const loadLatest = useCallback(async () => {
    try {
      const [remote, pending] = await Promise.all([fetchEntries(120), getOutbox()]);
      setEntries((previous) => mergeEntryLists(previous ?? [], mergeOutboxEntries(remote, pending)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your entries.");
      const pending = await getOutbox();
      setEntries((previous) => previous ?? mergeOutboxEntries([], pending));
    }
  }, []);

  const flushPending = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    setFlushing(true);
    try {
      const result = await flushOutbox((payload, id) => createEntry(payload, id), isOfflineError);
      if (result.sent > 0) await loadLatest();
      setSyncError(result.failed[0]?.message ?? null);
    } finally {
      flushingRef.current = false;
      setFlushing(false);
      setOutboxCount((await getOutbox()).length);
    }
  }, [loadLatest]);

  useEffect(() => {
    let active = true;
    (async () => {
      const raw = window.localStorage.getItem(SLEEPING_KEY);
      const parsed = raw ? Number(raw) : Number.NaN;
      const storedTimer = Number.isFinite(parsed) ? parsed : null;
      if (active && storedTimer) setSleepingSince(storedTimer);

      await flushPending();

      try {
        const [remote, pending] = await Promise.all([fetchEntries(120), getOutbox()]);
        if (active) {
          setEntries((previous) => mergeEntryLists(previous ?? [], mergeOutboxEntries(remote, pending)));
        }
      } catch (caught) {
        if (!active) return;
        setError(
          navigator.onLine === false
            ? "You're offline. Saves stay on this device until the connection is back."
            : caught instanceof Error
              ? caught.message
              : "Could not load your entries.",
        );
        const pending = await getOutbox();
        if (active) setEntries((previous) => previous ?? mergeOutboxEntries([], pending));
      }

      try {
        const data = await fetchSchedule();
        if (active) setScheduleState(data);
      } catch {
        // The rest of the page still works without a schedule.
      }

      try {
        const list = await fetchCheckins(1);
        if (active) setLatestCheckin(list[0] ?? null);
      } catch {
        // Check-ins are optional.
      }
    })();

    return () => {
      active = false;
    };
  }, [flushPending]);

  useEffect(() => {
    void (async () => setOutboxCount((await getOutbox()).length))();
    const onOnline = () => void flushPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushPending]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initial = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, []);

  const todayStart = now === null ? null : dayKey(now);
  const selectedDayStart = (selectedDate === null ? null : parseDateKey(selectedDate)) ?? todayStart;
  const weekStart = selectedDayStart === null ? null : startOfWeek(selectedDayStart);

  useEffect(() => {
    if (weekStart === null) return;
    let active = true;
    (async () => {
      try {
        const weekEntries = await fetchEntriesRange(addDays(weekStart, -1), addDays(weekStart, 7), 500);
        if (!active) return;
        setEntries((previous) => mergeEntryLists(previous ?? [], weekEntries));
      } catch (caught) {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load that week.");
      } finally {
        if (active) setLoadedWeek(weekStart);
      }
    })();
    return () => {
      active = false;
    };
  }, [weekStart]);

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
    loadedWeek,
    dialogState,
    setDialogState,
    loadLatest,
    flushPending,
    todayStart,
    selectedDayStart,
    weekStart,
  };
}
