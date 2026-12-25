import { assertSameOrigin, requireDataOwner } from "@/lib/server/auth";
import { withDatabase } from "@/lib/server/db";
import { jsonError, noStoreJson, readRequestBody } from "@/lib/server/responses";
import {
  ApiError,
  makeEntry,
  makeSchedule,
  normalizeCheckinFields,
  normalizeEntryInput,
  normalizeScheduleInput,
} from "@/lib/server/validation";
import type { Checkin, Entry, ScheduleBlock, ScheduleVersion } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function idFrom(value: unknown, prefix: string): string {
  if (typeof value === "string" && /^[A-Za-z0-9_-]{8,80}$/.test(value)) return value;
  return `${prefix}-${crypto.randomUUID()}`;
}

function importedEntry(raw: unknown): Entry {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new ApiError("Each imported sleep must be a JSON object.");
  }
  const data = raw as Record<string, unknown>;
  const fields = normalizeEntryInput(data);
  const id = idFrom(data.id, "imported");
  const now = Date.now();
  const createdAt = typeof data.createdAt === "number" && Number.isFinite(data.createdAt) ? data.createdAt : now;
  const updatedAt = typeof data.updatedAt === "number" && Number.isFinite(data.updatedAt) ? data.updatedAt : now;
  return { id, ...fields, createdAt, updatedAt };
}

function importedCheckin(raw: unknown): Checkin {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new ApiError("Each imported check-in must be a JSON object.");
  }
  const data = raw as Record<string, unknown>;
  const fields = normalizeCheckinFields(data);
  const id = idFrom(data.id, "imported");
  const now = Date.now();
  const createdAt = typeof data.createdAt === "number" && Number.isFinite(data.createdAt) ? data.createdAt : now;
  const updatedAt = typeof data.updatedAt === "number" && Number.isFinite(data.updatedAt) ? data.updatedAt : now;
  return { id, ...fields, createdAt, updatedAt };
}

function importedSchedule(raw: unknown): ScheduleVersion {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new ApiError("The imported schedule must be a JSON object.");
  }
  const data = raw as Record<string, unknown>;
  const blocks: ScheduleBlock[] = normalizeScheduleInput(data);
  const base = makeSchedule(idFrom(data.id, "imported-schedule"), data, blocks);
  return { ...base, createdAt: typeof data.createdAt === "number" && Number.isFinite(data.createdAt) ? data.createdAt : base.createdAt };
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const body = await readRequestBody(request);
    const rawEntries = body.entries === undefined ? [] : body.entries;
    const rawCheckins = body.checkins === undefined ? [] : body.checkins;
    if (!Array.isArray(rawEntries)) throw new ApiError("The import needs an entries list.");
    if (!Array.isArray(rawCheckins)) throw new ApiError("The import needs a check-ins list.");
    if (rawEntries.length > 5000 || rawCheckins.length > 5000) {
      throw new ApiError("That file is too large to import (up to 5000 rows of each type).");
    }

    // Validate everything before changing the stored data, so a bad row cannot leave a half import behind.
    const entries = rawEntries.map(importedEntry);
    const checkins = rawCheckins.map(importedCheckin);
    let schedules: ScheduleVersion[] = [];
    if (body.schedules !== undefined) {
      if (!Array.isArray(body.schedules)) throw new ApiError("The schedules list in this file is not valid.");
      schedules = body.schedules.map(importedSchedule);
    } else if (body.schedule) {
      schedules = [importedSchedule(body.schedule)];
    }

    const result = await withDatabase(async (db, commit) => {
      const entryIds = new Set(db.entries.map((entry) => entry.id));
      const checkinIds = new Set(db.checkins.map((checkin) => checkin.id));
      const scheduleIds = new Set(db.schedules.map((schedule) => schedule.id));
      const existingScheduleKeys = new Set(
        db.schedules.map((schedule) => `${schedule.effectiveFrom}:${JSON.stringify(schedule.blocks)}`),
      );

      let addedEntries = 0;
      let addedCheckins = 0;
      let addedSchedule = false;

      for (const entry of entries) {
        if (entryIds.has(entry.id)) continue;
        entryIds.add(entry.id);
        db.entries.push(entry);
        addedEntries += 1;
      }
      for (const checkin of checkins) {
        if (checkinIds.has(checkin.id)) continue;
        checkinIds.add(checkin.id);
        db.checkins.push(checkin);
        addedCheckins += 1;
      }
      for (const schedule of schedules) {
        const key = `${schedule.effectiveFrom}:${JSON.stringify(schedule.blocks)}`;
        if (scheduleIds.has(schedule.id) || existingScheduleKeys.has(key)) continue;
        scheduleIds.add(schedule.id);
        existingScheduleKeys.add(key);
        db.schedules.push(schedule);
        addedSchedule = true;
      }

      if (addedEntries > 0 || addedCheckins > 0 || addedSchedule) await commit(db);
      return { entries: addedEntries, checkins: addedCheckins, schedule: addedSchedule };
    });

    return noStoreJson(result);
  } catch (error) {
    return jsonError(error);
  }
}
