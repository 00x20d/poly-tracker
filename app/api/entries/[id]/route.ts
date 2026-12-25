import { assertSameOrigin, requireDataOwner } from "@/lib/server/auth";
import { withDatabase } from "@/lib/server/db";
import { jsonError, noStoreJson, readOptionalJson } from "@/lib/server/responses";
import { ApiError, makeEntry, mergeEntryPatch } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const { id } = await context.params;
    const raw = await readOptionalJson(request);
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      throw new ApiError("Request body must be a JSON object.");
    }

    const entry = await withDatabase(async (db, commit) => {
      const index = db.entries.findIndex((row) => row.id === id);
      if (index === -1) throw new ApiError("That sleep entry was not found.", 404);
      const fields = mergeEntryPatch(db.entries[index], raw as Record<string, unknown>);
      const updated = makeEntry(fields, id, db.entries[index]);
      db.entries[index] = updated;
      await commit(db);
      return updated;
    });

    return noStoreJson({ entry });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const { id } = await context.params;
    const found = await withDatabase(async (db, commit) => {
      const next = db.entries.filter((row) => row.id !== id);
      if (next.length === db.entries.length) return false;
      db.entries = next;
      await commit(db);
      return true;
    });
    if (!found) throw new ApiError("That sleep entry was not found.", 404);
    return noStoreJson({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
