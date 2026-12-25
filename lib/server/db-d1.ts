import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { emptyDatabase, type Database } from "./db-types";

const TABLE = "intervals_user_state";

interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}

interface D1DatabaseLike {
  prepare(query: string): D1Statement;
}

function database(): D1DatabaseLike {
  const env = getCloudflareContext().env as unknown as { DB?: D1DatabaseLike };
  if (!env.DB) throw new Error("The site database is not configured.");
  return env.DB;
}

const ready = new WeakSet<object>();

async function ensureTable(db: D1DatabaseLike): Promise<void> {
  if (ready.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS ${TABLE} (` +
        "user_id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)",
    )
    .run();
  ready.add(db);
}

function normalize(raw: string): Database {
  const parsed = JSON.parse(raw) as Partial<Database>;
  return {
    entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
    schedules: Array.isArray(parsed.schedules) ? parsed.schedules : [],
  };
}

const queues = new Map<string, Promise<unknown>>();

/** Reads and writes one user's JSON data in D1, one job at a time per user. */
export function withHostedDatabase<T>(
  owner: string,
  job: (db: Database, commit: (next: Database) => Promise<void>) => Promise<T> | T,
): Promise<T> {
  const previous = queues.get(owner) ?? Promise.resolve();
  const run = previous.then(async () => {
    const db = await database();
    await ensureTable(db);
    const row = await db
      .prepare(`SELECT data FROM ${TABLE} WHERE user_id = ?`)
      .bind(owner)
      .first<{ data: string }>();
    const data = row ? normalize(row.data) : emptyDatabase();
    return job(data, async (next) => {
      await db
        .prepare(
          `INSERT INTO ${TABLE} (user_id, data, updated_at) VALUES (?, ?, ?) ` +
            "ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
        )
        .bind(owner, JSON.stringify(next), Date.now())
        .run();
    });
  });
  queues.set(
    owner,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );
  return run;
}
