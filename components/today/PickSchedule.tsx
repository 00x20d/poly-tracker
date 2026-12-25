"use client";

import { useState } from "react";
import type { ScheduleResponse } from "@/lib/types";
import { dayKey, formatDuration } from "@/lib/date";
import { PLAN_PRESETS, browserTimezone, presetById } from "@/lib/schedule";
import { saveSchedule } from "@/lib/api";
import { totalBlocks } from "@/lib/sleep";

export function PickSchedule({ onSaved }: { onSaved: (schedule: ScheduleResponse) => void }) {
  const [busyPreset, setBusyPreset] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (presetId: string) => {
    const preset = presetById(presetId);
    if (!preset) return;
    setBusyPreset(presetId);
    setError(null);
    try {
      const data = await saveSchedule({
        name: preset.name,
        preset: preset.id,
        blocks: preset.blocks,
        timezone: browserTimezone(),
        effectiveFrom: dayKey(Date.now()),
      });
      onSaved(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that schedule.");
      setBusyPreset(null);
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Pick a schedule to start</h2>
      <div className="grid grid-cols-2 gap-2">
        {PLAN_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => void choose(preset.id)}
            disabled={busyPreset !== null}
            className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:bg-muted disabled:opacity-60"
          >
            <span className="text-sm font-medium">{preset.name}</span>
            <span className="text-xs text-muted-foreground">
              {busyPreset === preset.id ? "Saving…" : formatDuration(totalBlocks(preset.blocks))}
            </span>
            <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{preset.blurb}</span>
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}
    </section>
  );
}
