"use client";

import { SCALES } from "@/lib/ratings";
import { RatingScale } from "../RatingScale";
import type { FormState } from "./types";

export function StepFeel({
  form,
  patch,
}: {
  form: FormState;
  patch: (changes: Partial<FormState>) => void;
}) {
  return (
    <div className="mt-4 space-y-5">
      <RatingScale
        label="Energy after"
        scale={SCALES.energy}
        value={form.energyAfter}
        onChange={(value) => patch({ energyAfter: value })}
        size="lg"
      />
      <RatingScale
        scale={SCALES.sleepQuality}
        value={form.quality}
        onChange={(value) => patch({ quality: value })}
        size="lg"
      />
      {form.kind !== "skipped" && (
        <RatingScale
          label="Sleepiness before sleep"
          scale={SCALES.sleepiness}
          value={form.sleepinessBefore}
          onChange={(value) => patch({ sleepinessBefore: value })}
          size="lg"
        />
      )}
    </div>
  );
}
