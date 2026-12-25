"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Plus, Trash2, Upload } from "lucide-react";
import {
  deleteAllData,
  fetchSchedule,
  importData,
  saveSchedule,
} from "@/lib/api";
import {
  formatDuration,
  formatMinutes,
  pad2,
  todayKey,
} from "@/lib/date";
import {
  PLAN_PRESETS,
  browserTimezone,
  presetById,
} from "@/lib/schedule";
import { totalBlocks } from "@/lib/sleep";
import type { ExportBundle, ScheduleBlock } from "@/lib/types";
import { cn } from "@/lib/utils";

function Heading({ label }: { label: string }) {
  return (
    <header>
      <h1 className="text-[15px] font-semibold uppercase tracking-[0.14em]">{label}</h1>
    </header>
  );
}

function parseTimeInput(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function ScheduleEditor() {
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

      <div className="grid grid-cols-2 gap-2">
        {PLAN_PRESETS.map((option) => {
          const selected = preset === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                const chosen = presetById(option.id);
                if (!chosen) return;
                setPreset(chosen.id);
                setBlocks(chosen.blocks.map((block) => ({ ...block })));
                setSaveState("idle");
                void save({ preset: chosen.id, blocks: chosen.blocks });
              }}
              disabled={saving}
              aria-pressed={selected}
              className={cn(
                "flex flex-col gap-1 rounded-2xl border p-3 text-left transition-colors disabled:opacity-60",
                selected ? "border-primary bg-primary/8" : "border-border bg-card hover:bg-muted",
              )}
            >
              <span className="flex items-center gap-1.5 text-sm font-medium">
                {selected && <Check className="size-3.5 text-primary" aria-hidden />}
                {option.name}
              </span>
              <span className="text-xs text-muted-foreground">{formatDuration(totalBlocks(option.blocks))}</span>
              <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{option.blurb}</span>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-muted-foreground">
        {currentPreset ? currentPreset.name : "Custom schedule"} · times in {browserTimezone()}
      </p>

      <details className="rounded-2xl border border-border bg-card px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium">Fine-tune the blocks</summary>
        <ul className="mt-3 space-y-2">
          {blocks.map((block, index) => (
            <li key={`${block.label}-${index}`} className="flex items-center gap-2">
              <select
                value={block.kind}
                onChange={(event) =>
                  editBlock(index, { kind: event.target.value === "core" ? "core" : "nap" })
                }
                aria-label={`Block ${index + 1} kind`}
                className="h-9 w-20 shrink-0 rounded-lg border border-border bg-background px-1.5 text-xs"
              >
                <option value="core">Core</option>
                <option value="nap">Nap</option>
              </select>
              <input
                type="time"
                value={`${pad2(Math.floor(block.startMin / 60) % 24)}:${pad2(block.startMin % 60)}`}
                onChange={(event) => {
                  const minutes = parseTimeInput(event.target.value);
                  if (minutes !== null) editBlock(index, { startMin: minutes });
                }}
                aria-label={`Block ${index + 1} start`}
                className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-sm tabular-nums"
              />
              <input
                type="number"
                min={5}
                max={600}
                step={5}
                value={block.durationMin}
                onChange={(event) => {
                  const minutes = Number(event.target.value);
                  if (Number.isFinite(minutes) && minutes >= 5 && minutes <= 600) {
                    editBlock(index, { durationMin: Math.round(minutes) });
                  }
                }}
                aria-label={`Block ${index + 1} duration in minutes`}
                className="h-9 w-16 shrink-0 rounded-lg border border-border bg-background px-2 text-sm tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  setBlocks((current) => current.filter((_, i) => i !== index));
                  setPreset("custom");
                  setDirty(true);
                  setSaveState("idle");
                }}
                aria-label={`Remove block ${index + 1}`}
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-muted"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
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
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
          >
            <Plus className="size-3.5" aria-hidden />
            Add block
          </button>
          <button
            type="button"
            onClick={() => void save({ preset, blocks })}
            disabled={!dirty || saving || blocks.length === 0}
            className="h-9 flex-1 rounded-lg bg-primary text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            Save blocks
          </button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          {blocks.length > 0
            ? `${blocks.length} blocks · first starts ${formatMinutes(Math.min(...blocks.map((block) => block.startMin)))}`
            : "Add at least one block."}
        </p>
      </details>
    </section>
  );
}

function ImportAndDelete() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setImporting(true);
    setError(null);
    setImportMessage(null);
    try {
      const bundle = JSON.parse(await file.text()) as ExportBundle;
      const result = await importData(bundle);
      const parts = [
        `${result.entries} ${result.entries === 1 ? "sleep" : "sleeps"}`,
        `${result.checkins} ${result.checkins === 1 ? "check-in" : "check-ins"}`,
      ];
      if (result.schedule) parts.push("schedule");
      setImportMessage(`Imported ${parts.join(", ")}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read that file.");
    } finally {
      setImporting(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const handleDeleteAll = async () => {
    setDeleting(true);
    setError(null);
    try {
      await deleteAllData();
      window.location.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete your data.");
      setDeleting(false);
    }
  };

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">Import and delete</h2>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Restore a JSON export</p>
          <p className="truncate text-xs text-muted-foreground">
            {importing ? "Importing…" : (importMessage ?? "Existing rows are kept")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={importing}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted disabled:opacity-60"
        >
          <Upload className="size-3.5" aria-hidden />
          Choose file
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
        />
      </div>

      <div className="space-y-2 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium">Delete everything</p>
          <p className="text-xs text-muted-foreground">sleeps, check-ins, schedule</p>
        </div>
        <div className="flex gap-2">
          <input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder="type delete"
            aria-label="Type delete to confirm"
            className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:border-primary"
          />
          <button
            type="button"
            onClick={() => void handleDeleteAll()}
            disabled={confirmation.trim().toLowerCase() !== "delete" || deleting}
            className="h-9 shrink-0 rounded-lg bg-skipped px-3 text-xs font-semibold text-white disabled:opacity-40"
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}
    </section>
  );
}

export function Settings() {
  return (
    <div className="space-y-6">
      <Heading label="Settings" />
      <ScheduleEditor />

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Export</h2>
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">Your data</p>
            <p className="text-xs text-muted-foreground">CSV · JSON</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <a
              href="/api/export?format=csv"
              download
              className="grid h-9 place-items-center rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
            >
              CSV
            </a>
            <a
              href="/api/export?format=json"
              download
              className="grid h-9 place-items-center rounded-lg border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
            >
              JSON
            </a>
          </div>
        </div>
      </section>

      <ImportAndDelete />

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">Account</p>
          <p className="truncate text-xs text-muted-foreground">Local mode — no sign-in required</p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
          Local mode
        </span>
      </div>
    </div>
  );
}

export default Settings;
