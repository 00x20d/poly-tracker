"use client";

import { cn } from "@/lib/utils";
import { RANGES } from "./ranges";
import type { RangeId } from "./ranges";

export function RangeTabs({
  rangeId,
  onSelect,
}: {
  rangeId: RangeId;
  onSelect: (id: RangeId) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 text-xs">
      {RANGES.map((range) => (
        <button
          key={range.id}
          type="button"
          onClick={() => onSelect(range.id)}
          aria-pressed={rangeId === range.id}
          className={cn(
            "h-8 rounded-md font-medium transition-colors",
            rangeId === range.id
              ? "bg-card text-foreground shadow-sm ring-1 ring-border"
              : "text-muted-foreground",
          )}
        >
          {range.label}
        </button>
      ))}
    </div>
  );
}
