"use client";

import { cn } from "@/lib/utils";

export function OptionGrid({
  label,
  hint,
  options,
  selected,
  onSelect,
}: {
  label: string;
  hint?: string;
  options: { value: string; label: string }[];
  selected: string | null;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {options.map((option) => {
          const active = selected === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option.value)}
              className={cn(
                "h-9 rounded-lg border text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ExactMinutes({
  label,
  hint,
  value,
  onChange,
  presets,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  presets: number[];
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-[11px] text-muted-foreground">{hint}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^0-9]/g, ""))}
          inputMode="numeric"
          placeholder="0"
          aria-label={`${label} in minutes`}
          className="h-11 w-16 shrink-0 rounded-xl border border-border bg-background px-3 text-base tabular-nums outline-none focus-visible:border-primary"
        />
        <span className="mr-0.5 shrink-0 text-xs text-muted-foreground">min</span>
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => onChange(preset === 0 ? "" : String(preset))}
            className="h-11 flex-1 rounded-xl border border-border text-sm tabular-nums text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {preset === 0 ? "0" : preset}
          </button>
        ))}
      </div>
    </div>
  );
}
