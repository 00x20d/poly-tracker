import { assertSameOrigin, requireDataOwner } from "@/lib/server/auth";
import { withDatabase } from "@/lib/server/db";
import { jsonError, noStoreJson, readRequestBody } from "@/lib/server/responses";
import { ApiError } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const body = await readRequestBody(request);
    if (body.confirm !== "DELETE-ALL") {
      throw new ApiError('Type "delete" to confirm.', 400);
    }
    await withDatabase(async (db, commit) => {
      db.entries = [];
      db.checkins = [];
      db.schedules = [];
      await commit(db);
    });
    return noStoreJson({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
