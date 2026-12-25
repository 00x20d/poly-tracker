"use client";

import { useEffect, useState } from "react";
import { fetchSchedule, saveSchedule } from "@/lib/api";
import { formatDuration, todayKey } from "@/lib/date";
import { browserTimezone, PLAN_PRESETS, presetById } from "@/lib/schedule";
import { totalBlocks } from "@/lib/sleep";
import type { ScheduleBlock } from "@/lib/types";
import { BlockEditor } from "./BlockEditor";
import { PresetGrid } from "./PresetGrid";

export function ScheduleEditor() {
  const [preset, setPreset] = useState("");
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetchSchedule();
        if (!active) return;
        if (response.schedule) {
          setPreset(response.schedule.preset);
          setBlocks(response.schedule.blocks);
        }
      } catch (caught) {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "Could not load your schedule.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const save = async (payload: { preset: string; blocks: ScheduleBlock[] }) => {
    setSaving(true);
    setError(null);
    try {
      const name = presetById(payload.preset)?.name ?? "Custom schedule";
      const response = await saveSchedule({
        name,
        preset: payload.preset,
        blocks: payload.blocks,
        timezone: browserTimezone(),
        effectiveFrom: todayKey(),
      });
      if (response.schedule) {
        setPreset(response.schedule.preset);
        setBlocks(response.schedule.blocks);
      }
      setSaveState("saved");
      setDirty(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save your schedule.");
      setSaveState("error");
    } finally {
      setSaving(false);
    }
  };

  const editBlock = (index: number, patch: Partial<ScheduleBlock>) => {
    setBlocks((current) => current.map((block, i) => (i === index ? { ...block, ...patch } : block)));
    setPreset("custom");
    setDirty(true);
    setSaveState("idle");
  };

  const removeBlock = (index: number) => {
    setBlocks((current) => current.filter((_, i) => i !== index));
    setPreset("custom");
    setDirty(true);
    setSaveState("idle");
  };

  const addBlock = () => {
    setBlocks((current) => [
      ...current,
      {
        label: `Nap ${current.length + 1}`,
        kind: "nap",
        startMin: 840,
        durationMin: 20,
      },
    ]);
    setPreset("custom");
    setDirty(true);
    setSaveState("idle");
  };

  const choosePreset = (option: (typeof PLAN_PRESETS)[number]) => {
    const chosen = presetById(option.id);
    if (!chosen) return;
    setPreset(chosen.id);
    setBlocks(chosen.blocks.map((block) => ({ ...block })));
    setSaveState("idle");
    void save({ preset: chosen.id, blocks: chosen.blocks });
  };

  if (loading) {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  const planned = totalBlocks(blocks);
  const currentPreset = presetById(preset);

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Schedule</h2>
        <p className="text-xs text-muted-foreground">
          {saving
            ? "Saving…"
            : saveState === "saved"
              ? "Saved"
              : blocks.length > 0
                ? `${formatDuration(planned)} planned a day`
                : "Nothing chosen yet"}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}

      <PresetGrid preset={preset} saving={saving} onSelect={choosePreset} />

      <p className="text-[11px] text-muted-foreground">
        {currentPreset ? currentPreset.name : "Custom schedule"} · times in {browserTimezone()}
      </p>

      <BlockEditor
        blocks={blocks}
        dirty={dirty}
        saving={saving}
        onEdit={editBlock}
        onRemove={removeBlock}
        onAdd={addBlock}
        onSave={() => void save({ preset, blocks })}
      />
    </section>
  );
}
