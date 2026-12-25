"use client";

import { useEffect, useState } from "react";
import {
  deleteCheckin as deleteCheckinRequest,
  deleteEntry as deleteEntryRequest,
  fetchCheckins,
  fetchEntriesRange,
  fetchSchedule,
} from "@/lib/api";
import {
  addDays,
  dayKey,
  formatDuration,
  parseDateKey,
  startOfWeek,
} from "@/lib/date";
import { getOutbox, mergeOutboxEntries } from "@/lib/outbox";
import { dayHasLog, summarizeDays } from "@/lib/sleep";
import type { Checkin, Entry, ScheduleVersion } from "@/lib/types";

interface WeekData {
  start: number;
  entries: Entry[];
  checkins: Checkin[];
  error: string | null;
}

export function useHistoryData(focusDay: string | null) {
  const [selectedDay, setSelectedDay] = useState<number | null>(() =>
    focusDay === null ? null : parseDateKey(focusDay),
  );
  const [now, setNow] = useState<number | null>(null);
  const [weekData, setWeekData] = useState<WeekData | null>(null);
  const [versions, setVersions] = useState<ScheduleVersion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyEntryId, setBusyEntryId] = useState<string | null>(null);
  const [busyCheckinId, setBusyCheckinId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetchSchedule();
        if (active) setVersions(response.versions);
      } catch {
        // The week still works without a schedule; planned values stay empty.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const todayStart = now === null ? null : dayKey(now);
  const dayStart = selectedDay ?? todayStart;
  const weekStart = dayStart === null ? null : startOfWeek(dayStart);

  useEffect(() => {
    if (weekStart === null) return;
    let active = true;

    (async () => {
      const weekEnd = addDays(weekStart, 7);
      let entries: Entry[] = [];
      let checkins: Checkin[] = [];
      let loadError: string | null = null;

      try {
        const [remoteEntries, outbox] = await Promise.all([
          fetchEntriesRange(weekStart, weekEnd, 500),
          getOutbox(),
        ]);
        entries = mergeOutboxEntries(remoteEntries, outbox).filter(
          (entry) => entry.startedAt >= weekStart && entry.startedAt < weekEnd,
        );
      } catch (caught) {
        loadError = caught instanceof Error ? caught.message : "Could not load this week.";
        const outbox = await getOutbox();
        entries = mergeOutboxEntries([], outbox).filter(
          (entry) => entry.startedAt >= weekStart && entry.startedAt < weekEnd,
        );
      }

      try {
        checkins = (await fetchCheckins(200, weekStart)).filter((checkin) => checkin.at < weekEnd);
      } catch {
        checkins = [];
      }

      if (active) {
        setWeekData({ start: weekStart, entries, checkins, error: loadError });
      }
    })();

    return () => {
      active = false;
    };
  }, [weekStart]);

  const currentWeek = weekData !== null && weekData.start === weekStart ? weekData : null;
  const shownError = error ?? currentWeek?.error ?? null;

  const removeEntry = async (id: string) => {
    setBusyEntryId(id);
    setError(null);
    try {
      await deleteEntryRequest(id);
      setWeekData((previous) =>
        previous
          ? { ...previous, entries: previous.entries.filter((entry) => entry.id !== id) }
          : previous,
      );
      setConfirmDeleteId(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete that entry.");
    } finally {
      setBusyEntryId(null);
    }
  };

  const removeCheckin = async (checkin: Checkin) => {
    setBusyCheckinId(checkin.id);
    setError(null);
    try {
      await deleteCheckinRequest(checkin.id);
      setWeekData((previous) =>
        previous
          ? {
              ...previous,
              checkins: previous.checkins.filter((row) => row.id !== checkin.id),
            }
          : previous,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete that check-in.");
    } finally {
      setBusyCheckinId(null);
    }
  };

  if (now === null || todayStart === null || dayStart === null || weekStart === null) {
    return { ready: false as const };
  }

  const days = summarizeDays(currentWeek?.entries ?? [], versions, now, weekStart, 7);
  const selectedSummary = days.find((day) => day.key === dayStart) ?? null;
  const selectedHeader =
    selectedSummary === null || !dayHasLog(selectedSummary)
      ? "No log"
      : selectedSummary.logged === 0 && selectedSummary.skipped > 0
        ? `${selectedSummary.skipped} skipped`
        : [
            formatDuration(selectedSummary.totalMin),
            selectedSummary.coreMin > 0 && selectedSummary.napMin > 0
              ? `${formatDuration(selectedSummary.coreMin)} core`
              : null,
            selectedSummary.skipped > 0 ? `${selectedSummary.skipped} skipped` : null,
          ]
            .filter(Boolean)
            .join(" · ");
  const dayEntries = (currentWeek?.entries ?? [])
    .filter((entry) => dayKey(entry.startedAt) === dayStart)
    .sort((a, b) => a.startedAt - b.startedAt);
  const dayCheckins = (currentWeek?.checkins ?? []).filter(
    (checkin) => checkin.at >= dayStart && checkin.at < addDays(dayStart, 1),
  );

  const updateEntry = (saved: Entry) => {
    setWeekData((previous) =>
      previous
        ? {
            ...previous,
            entries: previous.entries.map((entry) => (entry.id === saved.id ? saved : entry)),
          }
        : previous,
    );
  };

  const updateCheckin = (saved: Checkin) => {
    setWeekData((previous) =>
      previous
        ? {
            ...previous,
            checkins: previous.checkins.map((checkin) =>
              checkin.id === saved.id ? saved : checkin,
            ),
          }
        : previous,
    );
  };

  return {
    ready: true as const,
    todayStart,
    dayStart,
    currentWeek,
    shownError,
    days,
    selectedHeader,
    dayEntries,
    dayCheckins,
    confirmDeleteId,
    setConfirmDeleteId,
    busyEntryId,
    busyCheckinId,
    removeEntry,
    removeCheckin,
    updateEntry,
    updateCheckin,
    setError,
    setSelectedDay,
  };
}
