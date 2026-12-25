import { assertSameOrigin, requireDataOwner } from "@/lib/server/auth";
import { withDatabase } from "@/lib/server/db";
import { jsonError, noStoreJson, readRequestBody } from "@/lib/server/responses";
import { makeSchedule, normalizeScheduleInput } from "@/lib/server/validation";
import { compareScheduleVersions } from "@/lib/sleep";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await withDatabase((db) => {
      const versions = [...db.schedules].sort(compareScheduleVersions);
      const now = Date.now();
      const active = versions.filter((version) => version.effectiveFrom <= now);
      const schedule = active.length > 0 ? active[active.length - 1] : null;
      return { schedule, versions };
    });
    return noStoreJson(data);
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    await requireDataOwner();
    const body = await readRequestBody(request);
    const blocks = normalizeScheduleInput(body);
    const data = await withDatabase(async (db, commit) => {
      const version = makeSchedule(crypto.randomUUID(), body, blocks);
      db.schedules.push(version);
      await commit(db);
      const versions = [...db.schedules].sort(compareScheduleVersions);
      const now = Date.now();
      const active = versions.filter((row) => row.effectiveFrom <= now);
      return { schedule: active.length > 0 ? active[active.length - 1] : null, versions };
    });
    return noStoreJson(data);
  } catch (error) {
    return jsonError(error);
  }
}
