import { NextResponse } from "next/server";
import { readDatabase } from "@/lib/server/db";
import { jsonError } from "@/lib/server/responses";
import { compareScheduleVersions } from "@/lib/sleep";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function iso(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : new Date(value).toISOString();
}

export async function GET(request: Request) {
  try {
    const format = new URL(request.url).searchParams.get("format") ?? "json";
    const db = await readDatabase();
    const entries = [...db.entries].sort((a, b) => b.startedAt - a.startedAt);
    const checkins = [...db.checkins].sort((a, b) => b.at - a.at);
    const schedules = [...db.schedules].sort(compareScheduleVersions);
    const date = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
      const header = [
        "id",
        "kind",
        "started_at",
        "ended_at",
        "duration_min",
        "onset_min",
        "wake_min",
        "quality",
        "energy_before",
        "energy_after",
        "sleepiness_before",
        "mood",
        "focus",
        "ease_of_sleep",
        "caffeine_mg",
        "substances",
        "notes",
        "source",
        "created_at",
        "updated_at",
      ];
      const rows = entries.map((entry) =>
        [
          entry.id,
          entry.kind,
          iso(entry.startedAt),
          iso(entry.endedAt),
          entry.durationMin,
          entry.onsetMin,
          entry.wakeMin,
          entry.quality,
          entry.energyBefore,
          entry.energyAfter,
          entry.sleepinessBefore ?? null,
          entry.mood,
          entry.focus,
          entry.easeOfSleep,
          entry.caffeineMg,
          entry.substances,
          entry.notes,
          entry.source,
          iso(entry.createdAt),
          iso(entry.updatedAt),
        ]
          .map(csvCell)
          .join(","),
      );
      const csv = [header.join(","), ...rows].join("\r\n") + "\r\n";
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="intervals-${date}.csv"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    if (format !== "json") {
      return NextResponse.json({ error: "Choose format=csv or format=json." }, { status: 400 });
    }

    const exportedAt = Date.now();
    const bundle = {
      app: "Intervals",
      version: 1,
      exportedAt,
      entries,
      checkins,
      schedules,
      schedule: schedules.length > 0 ? schedules[schedules.length - 1] : null,
    };
    return new NextResponse(JSON.stringify(bundle, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="intervals-${date}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
