import type { ScheduleBlock, ScheduleVersion } from "../../types";
import { ApiError, assertRecord, finiteNumber, isRecord } from "./basic";

export const ENTRY_KINDS = new Set(["core", "nap"]);

export function normalizeScheduleInput(body: unknown): ScheduleBlock[] {
  const data = assertRecord(body);
  if (!Array.isArray(data.blocks)) throw new ApiError("Add at least one block.");
  if (data.blocks.length === 0) throw new ApiError("Add at least one block.");
  if (data.blocks.length > 24) throw new ApiError("A schedule can have at most 24 blocks.");
  return data.blocks.map((raw, index) => {
    if (!isRecord(raw)) throw new ApiError(`Block ${index + 1} is not valid.`);
    const kind = raw.kind;
    if (kind !== "core" && kind !== "nap") throw new ApiError("Each block must be a core sleep or a nap.");
    const startMinRaw = finiteNumber(raw.startMin);
    const durationRaw = finiteNumber(raw.durationMin);
    if (startMinRaw === null || durationRaw === null) throw new ApiError("Each block needs a start time and duration.");
    const durationMin = Math.round(durationRaw);
    if (durationMin < 1 || durationMin > 1440) throw new ApiError("Each block must last between 1 minute and 24 hours.");
    const startMin = ((Math.round(startMinRaw) % 1440) + 1440) % 1440;
    const labelRaw = typeof raw.label === "string" ? raw.label.trim() : "";
    const label = (labelRaw || (kind === "core" ? "Core" : `Nap ${index + 1}`)).slice(0, 40);
    return { label, kind, startMin, durationMin } satisfies ScheduleBlock;
  });
}

export function makeSchedule(id: string, body: Record<string, unknown>, blocks: ScheduleBlock[]): ScheduleVersion {
  const effectiveFromRaw = finiteNumber(body.effectiveFrom);
  const name = (typeof body.name === "string" && body.name.trim() ? body.name.trim() : "Custom schedule").slice(0, 80);
  const preset = (typeof body.preset === "string" && body.preset.trim() ? body.preset.trim() : "custom").slice(0, 40);
  const timezone = (typeof body.timezone === "string" && body.timezone.trim() ? body.timezone.trim() : "UTC").slice(0, 80);
  return {
    id,
    name,
    preset,
    blocks,
    timezone,
    effectiveFrom: effectiveFromRaw === null ? Date.now() : Math.round(effectiveFromRaw),
    createdAt: Date.now(),
  };
}

export function isEntryKind(value: unknown): value is "core" | "nap" | "skipped" {
  return value === "core" || value === "nap" || value === "skipped";
}
