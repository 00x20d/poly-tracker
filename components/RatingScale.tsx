"use client";

import { cn } from "@/lib/utils";

export interface RatingScaleLike {
  label: string;
  words: readonly string[];
  emojis: readonly string[];
}

interface RatingScaleProps {
  scale: RatingScaleLike;
  value: number | null;
  onChange: (value: number | null) => void;
  label?: string;
  size?: "sm" | "md" | "lg";
  showHeader?: boolean;
}

export function RatingScale({
  scale,
  value,
  onChange,
  label,
  size = "md",
  showHeader = true,
}: RatingScaleProps) {
  const heading = label ?? scale.label;
  const selectedWord = value ? scale.words[value - 1] : "Not rated";

  return (
    <div className="space-y-2">
      {showHeader && (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium">{heading}</span>
          <span className="text-xs text-muted-foreground">{selectedWord}</span>
        </div>
      )}
      <div role="group" aria-label={heading} className="grid grid-cols-5 gap-1.5">
        {scale.emojis.map((emoji, index) => {
          const score = index + 1;
          const selected = value === score;
          const word = scale.words[index];
          return (
            <button
              key={score}
              type="button"
              aria-pressed={selected}
              aria-label={`${heading}: ${word} (${score} of 5)`}
              onClick={() => onChange(selected ? null : score)}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border transition-colors",
                size === "lg"
                  ? "min-h-20 px-1 py-2"
                  : size === "sm"
                    ? "min-h-12 px-1 py-1"
                    : "min-h-16 px-1 py-1.5",
                selected
                  ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                  : "border-border bg-background hover:border-primary/40 hover:bg-muted",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "leading-none",
                  size === "lg" ? "text-3xl" : size === "sm" ? "text-lg" : "text-2xl",
                )}
              >
                {emoji}
              </span>
              <span
                className={cn(
                  "max-w-full truncate leading-tight text-muted-foreground",
                  size === "lg" ? "text-[11px]" : "text-[9px]",
                  selected && "text-foreground",
                )}
              >
                {word}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
