import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { emptyDatabase, type Database } from "./db-types";

let queue: Promise<unknown> = Promise.resolve();

function dataFile(): string {
  return process.env.INTERVALS_DATA_FILE || path.join(process.cwd(), "data", "db.json");
}

async function load(): Promise<Database> {
  try {
    const raw = await fs.readFile(/* turbopackIgnore: true */ dataFile(), "utf8");
    const parsed = JSON.parse(raw) as Partial<Database>;
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyDatabase();
    throw error;
  }
}

async function save(db: Database): Promise<void> {
  const file = dataFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(/* turbopackIgnore: true */ temp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(/* turbopackIgnore: true */ temp, file);
}

/** Serializes read-modify-write jobs for the local JSON file. */
export function withLocalDatabase<T>(
  job: (db: Database, commit: (next: Database) => Promise<void>) => Promise<T> | T,
): Promise<T> {
  const run = queue.then(async () => {
    const db = await load();
    const commit = async (next: Database) => {
      await save(next);
    };
    return job(db, commit);
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
