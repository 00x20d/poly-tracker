"use client";

import type {
  Checkin,
  CheckinInput,
  Entry,
  EntryInput,
  EntryPatch,
  ExportBundle,
  ImportResult,
  ScheduleInput,
  ScheduleResponse,
} from "./types";

export const CACHE_PREFIX = "intervals.cache.";
export const OFFLINE_READ_EVENT = "intervals:offline-read";

function emitOfflineRead(at: number | null) {
  window.dispatchEvent(new CustomEvent(OFFLINE_READ_EVENT, { detail: at }));
}

export function isOfflineError(error: unknown): boolean {
  if ((typeof navigator !== "undefined" && navigator.onLine === false) || error instanceof TypeError) {
    return true;
  }
  const message = error instanceof Error ? error.message : "";
  return /failed to fetch|networkerror|load failed|network request failed|the internet connection appears to be offline/i.test(
    message,
  );
}

async function readJson<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok) throw new Error(body?.error ?? `Request failed (${response.status})`);
  return body as T;
}

function readCache<T>(key: string): { at: number; value: T } | null {
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: unknown; value?: unknown };
    if (!parsed || typeof parsed.at !== "number" || parsed.value === undefined) return null;
    if (Date.now() - parsed.at > 30 * 86_400_000) return null;
    return { at: parsed.at, value: parsed.value as T };
  } catch {
    return null;
  }
}

async function cachedGet<T>(url: string, cacheKey: string): Promise<T> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    const data = await readJson<T>(response);
    try {
      window.localStorage.setItem(CACHE_PREFIX + cacheKey, JSON.stringify({ at: Date.now(), value: data }));
    } catch {
      // Storage can be full or blocked; the network response is still valid.
    }
    emitOfflineRead(null);
    return data;
  } catch (error) {
    if (!isOfflineError(error)) throw error;
    const cached = readCache<T>(cacheKey);
    emitOfflineRead(cached?.at ?? null);
    if (cached) return cached.value;
    throw error;
  }
}

export async function fetchEntries(limit = 100): Promise<Entry[]> {
  return (await cachedGet<{ entries: Entry[] }>(`/api/entries?limit=${limit}`, "entries:latest")).entries;
}

export async function fetchEntriesRange(from: number, to: number, limit = 500): Promise<Entry[]> {
  const params = new URLSearchParams({ from: String(from), to: String(to), limit: String(limit) });
  return (
    await cachedGet<{ entries: Entry[] }>(
      `/api/entries?${params.toString()}`,
      `entries:range:${from}:${to}:${limit}`,
    )
  ).entries;
}

export async function updateEntry(id: string, patch: EntryPatch): Promise<Entry> {
  const response = await fetch(`/api/entries/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return (await readJson<{ entry: Entry }>(response)).entry;
}

export async function deleteEntry(id: string): Promise<void> {
  const response = await fetch(`/api/entries/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Could not delete that (${response.status})`);
  }
}

export async function fetchSchedule(): Promise<ScheduleResponse> {
  return cachedGet<ScheduleResponse>("/api/schedule", "schedule");
}

export async function saveSchedule(input: ScheduleInput): Promise<ScheduleResponse> {
  const response = await fetch("/api/schedule", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return readJson<ScheduleResponse>(response);
}

export async function fetchCheckins(limit = 100, from?: number): Promise<Checkin[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (from !== undefined) params.set("from", String(from));
  const key = from === undefined ? `checkins:${limit}` : `checkins:${limit}:${from}`;
  return (await cachedGet<{ checkins: Checkin[] }>(`/api/checkins?${params.toString()}`, key)).checkins;
}

export async function createCheckin(input: CheckinInput): Promise<Checkin> {
  const response = await fetch("/api/checkins", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return (await readJson<{ checkin: Checkin }>(response)).checkin;
}

export async function updateCheckin(id: string, patch: Partial<CheckinInput>): Promise<Checkin> {
  const response = await fetch(`/api/checkins/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return (await readJson<{ checkin: Checkin }>(response)).checkin;
}

export async function deleteCheckin(id: string): Promise<void> {
  const response = await fetch(`/api/checkins/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok && response.status !== 404) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Could not delete that check-in (${response.status})`);
  }
}

export async function createEntry(input: EntryInput, outboxId?: string): Promise<Entry> {
  const response = await fetch("/api/entries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(outboxId ? { ...input, id: outboxId } : input),
  });
  return (await readJson<{ entry: Entry }>(response)).entry;
}

export async function importData(bundle: ExportBundle): Promise<ImportResult> {
  const response = await fetch("/api/import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bundle),
  });
  return readJson<ImportResult>(response);
}

export async function deleteAllData(): Promise<void> {
  const response = await fetch("/api/data", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ confirm: "DELETE-ALL" }),
  });
  await readJson<{ ok: boolean }>(response);
}
