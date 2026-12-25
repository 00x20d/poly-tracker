import "server-only";

import { isHosted } from "@/lib/freebuff";
import { requireDataOwner } from "./auth";
import type { Database } from "./db-types";

export type { Database } from "./db-types";

/**
 * Runs a read-modify-write job against the current user's data.
 * Local runs use data/db.json; the hosted site uses D1, keyed by account id.
 */
export async function withDatabase<T>(
  job: (db: Database, commit: (next: Database) => Promise<void>) => Promise<T> | T,
): Promise<T> {
  if (!isHosted()) {
    const { withLocalDatabase } = await import("./db-local");
    return withLocalDatabase(job);
  }
  const owner = await requireDataOwner();
  const { withHostedDatabase } = await import("./db-d1");
  return withHostedDatabase(owner, job);
}

export async function readDatabase(): Promise<Database> {
  return withDatabase((db) => db);
}
