"use client";

import { Plus, Trash2 } from "lucide-react";
import { formatMinutes, pad2 } from "@/lib/date";
import type { ScheduleBlock } from "@/lib/types";
import { parseTimeInput } from "./parse-time";

export function BlockEditor({
  blocks,
  dirty,
  saving,
  onEdit,
  onRemove,
  onAdd,
  onSave,
}: {
  blocks: ScheduleBlock[];
  dirty: boolean;
  saving: boolean;
  onEdit: (index: number, patch: Partial<ScheduleBlock>) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  onSave: () => void;
}) {
  return (
    <details className="rounded-2xl border border-border bg-card px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium">Fine-tune the blocks</summary>
      <ul className="mt-3 space-y-2">
        {blocks.map((block, index) => (
          <li key={`${block.label}-${index}`} className="flex items-center gap-2">
            <select
              value={block.kind}
              onChange={(event) =>
                onEdit(index, { kind: event.target.value === "core" ? "core" : "nap" })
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
                if (minutes !== null) onEdit(index, { startMin: minutes });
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
                  onEdit(index, { durationMin: Math.round(minutes) });
                }
              }}
              aria-label={`Block ${index + 1} duration in minutes`}
              className="h-9 w-16 shrink-0 rounded-lg border border-border bg-background px-2 text-sm tabular-nums"
            />
            <button
              type="button"
              onClick={() => onRemove(index)}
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
          onClick={onAdd}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-muted"
        >
          <Plus className="size-3.5" aria-hidden />
          Add block
        </button>
        <button
          type="button"
          onClick={onSave}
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
  );
}
