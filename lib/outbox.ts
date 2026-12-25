"use client";

import type { Entry, EntryInput } from "./types";

export interface OutboxRecord {
  id: string;
  payload: EntryInput;
  queuedAt: number;
}

const DB_NAME = "intervals-outbox";
const STORE = "entries";

function openOutbox(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      let result: unknown;
      try {
        const req = run(store);
        req.onsuccess = () => {
          result = req.result;
        };
        req.onerror = () => reject(req.error ?? new Error("Outbox request failed"));
      } catch (error) {
        reject(error);
        return;
      }
      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error("Outbox request failed"));
      };
    };
    request.onerror = () => reject(request.error ?? new Error("Could not open the outbox"));
  });
}

function openOutboxTx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction(STORE, mode);
        const req = run(tx.objectStore(STORE));
        let result: T;
        req.onsuccess = () => {
          result = req.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error("Outbox request failed"));
        };
      } catch (error) {
        db.close();
        reject(error);
      }
    };
    request.onerror = () => reject(request.error ?? new Error("Could not open the outbox"));
  });
}

export async function addToOutbox(payload: EntryInput): Promise<OutboxRecord> {
  const record: OutboxRecord = { id: crypto.randomUUID(), payload, queuedAt: Date.now() };
  await openOutboxTx("readwrite", (store) => store.add(record));
  return record;
}

export function outboxEntry(record: OutboxRecord): Entry {
  const { payload } = record;
  return {
    ...payload,
    id: record.id,
    durationMin:
      payload.endedAt === null ? null : Math.max(0, Math.round((payload.endedAt - payload.startedAt) / 60_000)),
    createdAt: record.queuedAt,
    updatedAt: record.queuedAt,
    pending: true,
  };
}

export function mergeOutboxEntries(entries: Entry[], records: OutboxRecord[]): Entry[] {
  return [...records.map(outboxEntry), ...entries].sort((a, b) => b.startedAt - a.startedAt);
}

export async function getOutbox(): Promise<OutboxRecord[]> {
  try {
    const records = await openOutboxTx<OutboxRecord[]>("readonly", (store) => store.getAll());
    return [...records].sort((a, b) => a.queuedAt - b.queuedAt);
  } catch {
    return [];
  }
}

export async function removeOutboxRecord(id: string): Promise<void> {
  await openOutboxTx("readwrite", (store) => store.delete(id));
}

export async function flushOutbox(
  send: (payload: EntryInput, id: string) => Promise<unknown>,
  isOfflineError: (error: unknown) => boolean,
): Promise<{ sent: number; failed: { id: string; message: string }[] }> {
  const records = await getOutbox();
  let sent = 0;
  const failed: { id: string; message: string }[] = [];
  for (const record of records) {
    try {
      await send(record.payload, record.id);
      await removeOutboxRecord(record.id);
      sent += 1;
    } catch (error) {
      if (!isOfflineError(error)) {
        failed.push({
          id: record.id,
          message: error instanceof Error ? error.message : "Could not save that.",
        });
      }
    }
  }
  return { sent, failed };
}

export async function clearOutbox(): Promise<void> {
  for (const record of await getOutbox()) await removeOutboxRecord(record.id).catch(() => undefined);
}

// Keep the unused legacy helper from tripping the linter if imported later.
void openOutbox;
