"use client";

import { Pencil } from "lucide-react";
import type { Entry } from "@/lib/types";
import { formatClock, formatDuration } from "@/lib/date";
import { entryAsleep } from "@/lib/sleep";
import { cn } from "@/lib/utils";
import { KIND_DOT, KIND_LABEL } from "./constants";

export function SlotExtras({
  extras,
  isToday,
  onEdit,
}: {
  extras: Entry[];
  isToday: boolean;
  onEdit: (entry: Entry) => void;
}) {
  if (extras.length === 0) return null;

  return (
    <div className="space-y-2 pt-1">
      <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
        {isToday ? "Also logged today" : "Also logged"}
      </p>
      <ul className="space-y-2">
        {extras.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-2"
          >
            <span className={cn("size-2 shrink-0 rounded-full", KIND_DOT[entry.kind])} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">
                {KIND_LABEL[entry.kind]}
                <span className="text-muted-foreground">
                  {" · "}
                  {entry.endedAt !== null
                    ? `${formatClock(entry.startedAt)}–${formatClock(entry.endedAt)}`
                    : formatClock(entry.startedAt)}
                </span>
              </p>
              {entry.kind !== "skipped" && (
                <p className="text-[11px] text-muted-foreground">
                  {entryAsleep(entry) === 0 ? "didn't sleep" : `asleep ${formatDuration(entryAsleep(entry))}`}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onEdit(entry)}
              aria-label="Edit entry"
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Pencil className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
