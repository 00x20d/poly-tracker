"use client";

import { ExactMinutes, OptionGrid } from "./controls";
import { FALL_ASLEEP_OPTIONS, WAKE_OPTIONS } from "./options";
import type { FormState } from "./types";

export function StepSleep({
  kind,
  onsetBucket,
  wakeBucket,
  onsetText,
  wakeText,
  awakeExceeds,
  patch,
}: {
  kind: FormState["kind"];
  onsetBucket: string | null;
  wakeBucket: string | null;
  onsetText: string;
  wakeText: string;
  awakeExceeds: boolean;
  patch: (changes: Partial<FormState>) => void;
}) {
  if (kind === "skipped") {
    return (
      <p className="mt-4 rounded-xl bg-muted px-3 py-3 text-xs text-muted-foreground">
        No sleep recorded — nothing to rate here.
      </p>
    );
  }

  return (
    <>
      <div className="mt-5 space-y-5">
        <OptionGrid
          label="Fell asleep"
          hint="roughly, not to the minute"
          options={FALL_ASLEEP_OPTIONS.map(({ value, label }) => ({ value, label }))}
          selected={onsetBucket}
          onSelect={(value) => {
            const option = FALL_ASLEEP_OPTIONS.find((item) => item.value === value);
            if (!option) return;
            if (option.minutes === null) {
              patch({ noSleep: true, onsetText: "" });
              return;
            }
            patch({ noSleep: false, onsetText: String(option.minutes) });
          }}
        />
        <OptionGrid
          label="Woke during"
          options={WAKE_OPTIONS.map(({ value, label }) => ({ value, label }))}
          selected={wakeBucket}
          onSelect={(value) => {
            const option = WAKE_OPTIONS.find((item) => item.value === value);
            if (option && option.minutes !== null) patch({ wakeText: String(option.minutes) });
          }}
        />
      </div>
      <div className="mt-5 space-y-4">
        <ExactMinutes
          label="Exact onset"
          hint="overrides the bucket"
          value={onsetText}
          onChange={(value) => patch({ noSleep: false, onsetText: value })}
          presets={[0, 5, 10, 20]}
        />
        <ExactMinutes
          label="Exact awake time"
          hint="overrides the bucket"
          value={wakeText}
          onChange={(value) => patch({ wakeText: value })}
          presets={[0, 5, 15, 30]}
        />
      </div>
      {awakeExceeds && (
        <p className="mt-3 rounded-xl bg-skipped/10 px-3 py-2 text-xs text-skipped">
          Time awake can't exceed the time in bed. Adjust the values or skip this step.
        </p>
      )}
    </>
  );
}
