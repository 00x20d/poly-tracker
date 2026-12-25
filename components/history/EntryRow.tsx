"use client";

import { Pencil, Trash2 } from "lucide-react";
import { formatClock, formatDuration } from "@/lib/date";
import type { Entry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { KIND_DOT, KIND_LABEL, entryDetail } from "./helpers";

export function EntryRow({
  entry,
  confirmDelete,
  busy,
  onConfirmDelete,
  onCancelDelete,
  onDelete,
  onEdit,
}: {
  entry: Entry;
  confirmDelete: boolean;
  busy: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const details = entryDetail(entry);
  const subline = [
    details || formatDuration(entry.durationMin),
    entry.pending ? "waiting to sync" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-start gap-3 rounded-2xl border border-border bg-card px-3.5 py-3">
      <span
        className={cn("mt-1.5 size-2 shrink-0 rounded-full", KIND_DOT[entry.kind])}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {KIND_LABEL[entry.kind]}
          {entry.kind !== "skipped" && entry.endedAt !== null && (
            <span className="font-normal text-muted-foreground">
              {` · ${formatClock(entry.startedAt)}–${formatClock(entry.endedAt)}`}
            </span>
          )}
          {entry.kind === "skipped" && (
            <span className="font-normal text-muted-foreground">
              {` · ${formatClock(entry.startedAt)}`}
            </span>
          )}
        </p>
        <p className="truncate text-xs text-muted-foreground">{subline}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <span className="mr-1 text-sm font-medium tabular-nums">
          {formatDuration(entry.durationMin)}
        </span>
        {entry.pending ? null : confirmDelete ? (
          <>
            <button
              type="button"
              onClick={onDelete}
              disabled={busy}
              className="h-8 rounded-lg bg-skipped px-2.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              className="h-8 rounded-lg border border-border px-2.5 text-xs"
            >
              Keep
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${KIND_LABEL[entry.kind].toLowerCase()} at ${formatClock(entry.startedAt)}`}
              className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Pencil className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={onConfirmDelete}
              aria-label={`Delete ${KIND_LABEL[entry.kind].toLowerCase()} at ${formatClock(entry.startedAt)}`}
              className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-skipped/10 hover:text-skipped"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </>
        )}
      </div>
    </li>
  );
}
