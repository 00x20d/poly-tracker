import type { Checkin } from "../../types";
import { ApiError, assertRecord, finiteNumber, optionalText, rating } from "./basic";

export function normalizeCheckinFields(body: unknown): Omit<Checkin, "id" | "createdAt" | "updatedAt"> {
  const data = assertRecord(body);
  const at = finiteNumber(data.at ?? Date.now());
  if (at === null) throw new ApiError("Check-in time must be a timestamp.");
  const get = (key: string, label: string) => {
    const value = rating(data[key], label);
    return value ?? null;
  };
  const checkin = {
    at,
    energy: get("energy", "Energy"),
    drowsiness: get("drowsiness", "Sleepiness"),
    mood: get("mood", "Mood"),
    focus: get("focus", "Focus"),
    note: optionalText(data.note, 2000, "Note") ?? null,
  };
  if (checkin.energy === null && checkin.drowsiness === null && checkin.mood === null && checkin.focus === null) {
    throw new ApiError("Rate at least one of the four.");
  }
  return checkin;
}
