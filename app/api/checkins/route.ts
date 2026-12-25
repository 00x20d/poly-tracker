import { assertSameOrigin, requireDataOwner } from "@/lib/server/auth";
import { withDatabase } from "@/lib/server/db";
import { jsonError, noStoreJson, readRequestBody } from "@/lib/server/responses";
import { normalizeCheckinFields } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limitRaw = Number(url.searchParams.get("limit") ?? "100");
    const limit = Number.isFinite(limitRaw) ? Math.min(1000, Math.max(1, Math.round(limitRaw))) : 100;
    const fromRaw = url.searchParams.get("from");
    const from = fromRaw === null ? null : Number(fromRaw);

    const checkins = await withDatabase((db) => {
      let rows = [...db.checkins].sort((a, b) => b.at - a.at);
      if (from !== null && Number.isFinite(from)) rows = rows.filter((checkin) => checkin.at >= from);
      return rows.slice(0, limit);
    });

    return noStoreJson({ checkins });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const body = await readRequestBody(request);
    const fields = normalizeCheckinFields(body);
    const checkin = await withDatabase(async (db, commit) => {
      const now = Date.now();
      const row = { id: crypto.randomUUID(), ...fields, createdAt: now, updatedAt: now };
      db.checkins.push(row);
      await commit(db);
      return row;
    });
    return noStoreJson({ checkin }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
