import { assertSameOrigin, requireDataOwner } from "@/lib/server/auth";
import { withDatabase } from "@/lib/server/db";
import { jsonError, noStoreJson, readOptionalJson } from "@/lib/server/responses";
import { ApiError } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function validatePatch(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new ApiError("Request body must be a JSON object.");
  }
  const data = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of ["at", "energy", "drowsiness", "mood", "focus", "note"] as const) {
    if (data[key] !== undefined) out[key] = data[key];
  }
  const ratingKeys = ["energy", "drowsiness", "mood", "focus"] as const;
  for (const key of ratingKeys) {
    if (out[key] !== undefined && out[key] !== null) {
      const value = out[key];
      if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) {
        throw new ApiError(`${key} must be a whole number from 1 to 5.`);
      }
    }
  }
  if (out.at !== undefined && (typeof out.at !== "number" || !Number.isFinite(out.at))) {
    throw new ApiError("Check-in time must be a timestamp.");
  }
  if (out.note !== undefined && out.note !== null) {
    if (typeof out.note !== "string") throw new ApiError("Note must be text.");
    out.note = out.note.trim().slice(0, 2000) || null;
  }
  return out;
}

export async function PATCH(request: Request, context: Context) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const { id } = await context.params;
    const patch = validatePatch(await readOptionalJson(request));
    const checkin = await withDatabase(async (db, commit) => {
      const index = db.checkins.findIndex((row) => row.id === id);
      if (index === -1) throw new ApiError("That check-in was not found.", 404);
      const merged = { ...db.checkins[index], ...patch, updatedAt: Date.now() };
      if (merged.energy === null && merged.drowsiness === null && merged.mood === null && merged.focus === null) {
        throw new ApiError("Rate at least one of the four.");
      }
      db.checkins[index] = merged;
      await commit(db);
      return merged;
    });
    return noStoreJson({ checkin });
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
      const next = db.checkins.filter((row) => row.id !== id);
      if (next.length === db.checkins.length) return false;
      db.checkins = next;
      await commit(db);
      return true;
    });
    if (!found) throw new ApiError("That check-in was not found.", 404);
    return noStoreJson({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
