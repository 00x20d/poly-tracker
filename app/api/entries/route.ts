import { NextResponse } from "next/server";
import { assertSameOrigin, requireDataOwner } from "@/lib/server/auth";
import { withDatabase } from "@/lib/server/db";
import { jsonError, noStoreJson, readRequestBody } from "@/lib/server/responses";
import { ApiError, makeEntry, normalizeEntryInput } from "@/lib/server/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limitRaw = Number(url.searchParams.get("limit") ?? "100");
    const limit = Number.isFinite(limitRaw) ? Math.min(1000, Math.max(1, Math.round(limitRaw))) : 100;
    const fromRaw = url.searchParams.get("from");
    const toRaw = url.searchParams.get("to");
    const from = fromRaw === null ? null : Number(fromRaw);
    const to = toRaw === null ? null : Number(toRaw);

    const entries = await withDatabase((db) => {
      let rows = [...db.entries].sort((a, b) => b.startedAt - a.startedAt);
      if (from !== null && Number.isFinite(from)) rows = rows.filter((entry) => entry.startedAt >= from);
      if (to !== null && Number.isFinite(to)) rows = rows.filter((entry) => entry.startedAt < to);
      return rows.slice(0, limit);
    });

    return noStoreJson({ entries });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const body = await readRequestBody(request);
    const suppliedId = typeof body.id === "string" ? body.id.trim() : "";
    const clientId = suppliedId && /^[A-Za-z0-9_-]{8,80}$/.test(suppliedId) ? suppliedId : null;
    const fields = normalizeEntryInput(body);

    const result = await withDatabase(async (db, commit) => {
      // Outbox retries send the same id. Return the saved row instead of duplicating it.
      if (clientId) {
        const existing = db.entries.find((entry) => entry.id === clientId);
        if (existing) return { entry: existing, created: false };
      }
      const id = clientId ?? crypto.randomUUID();
      const entry = makeEntry(fields, id);
      db.entries.push(entry);
      await commit(db);
      return { entry, created: true };
    });

    return noStoreJson({ entry: result.entry }, { status: result.created ? 201 : 200 });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT() {
  throw new ApiError("Use POST to add an entry.", 405);
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: { Allow: "GET, POST" } });
}
