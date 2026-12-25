"use client";

import { Check } from "lucide-react";
import { formatDuration } from "@/lib/date";
import { PLAN_PRESETS } from "@/lib/schedule";
import { totalBlocks } from "@/lib/sleep";
import { cn } from "@/lib/utils";

export function PresetGrid({
  preset,
  saving,
  onSelect,
}: {
  preset: string;
  saving: boolean;
  onSelect: (option: (typeof PLAN_PRESETS)[number]) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {PLAN_PRESETS.map((option) => {
        const selected = preset === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onSelect(option)}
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
  );
}
