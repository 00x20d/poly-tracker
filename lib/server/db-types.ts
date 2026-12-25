import type { Checkin, Entry, ScheduleVersion } from "../types";

export interface Database {
  entries: Entry[];
  checkins: Checkin[];
  schedules: ScheduleVersion[];
}

export function emptyDatabase(): Database {
  return { entries: [], checkins: [], schedules: [] };
}
