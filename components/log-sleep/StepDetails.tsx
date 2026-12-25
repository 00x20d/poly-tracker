"use client";

import { SCALES } from "@/lib/ratings";
import { RatingScale } from "../RatingScale";
import type { FormState } from "./types";

export function StepDetails({
  form,
  patch,
}: {
  form: FormState;
  patch: (changes: Partial<FormState>) => void;
}) {
  return (
    <div className="mt-4 space-y-5">
      <RatingScale
        label="Energy before"
        scale={SCALES.energy}
        value={form.energyBefore}
        onChange={(value) => patch({ energyBefore: value })}
      />
      <RatingScale
        scale={SCALES.mood}
        value={form.mood}
        onChange={(value) => patch({ mood: value })}
      />
      <RatingScale
        scale={SCALES.focus}
        value={form.focus}
        onChange={(value) => patch({ focus: value })}
      />
      <RatingScale
        scale={SCALES.easeOfSleep}
        value={form.easeOfSleep}
        onChange={(value) => patch({ easeOfSleep: value })}
      />
      <div className="space-y-2">
        <span className="text-sm font-medium">Caffeine</span>
        <div className="flex items-center gap-2">
          <input
            value={form.caffeineText}
            onChange={(event) => patch({ caffeineText: event.target.value.replace(/[^0-9]/g, "") })}
            inputMode="numeric"
            placeholder="mg"
            aria-label="Caffeine in milligrams"
            className="h-11 w-24 rounded-xl border border-border bg-background px-3 text-base tabular-nums outline-none focus-visible:border-primary"
          />
          {[0, 80, 160].map((amount) => (
            <button
              key={amount}
              type="button"
              onClick={() => patch({ caffeineText: String(amount) })}
              className="h-11 flex-1 rounded-xl border border-border text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {amount}
            </button>
          ))}
        </div>
      </div>
      <label className="block space-y-2">
        <span className="text-sm font-medium">Food or substances</span>
        <input
          value={form.substances}
          onChange={(event) => patch({ substances: event.target.value })}
          placeholder="e.g. big lunch, one coffee"
          className="h-11 w-full rounded-xl border border-border bg-background px-3 text-base outline-none focus-visible:border-primary"
        />
      </label>
      <label className="block space-y-2">
        <span className="text-sm font-medium">
          {form.kind === "skipped" ? "Why was it skipped?" : "Notes or dreams"}
        </span>
        <textarea
          value={form.notes}
          onChange={(event) => patch({ notes: event.target.value })}
          rows={3}
          placeholder={
            form.kind === "skipped" ? "e.g. out with friends" : "Anything worth remembering"
          }
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-base outline-none focus-visible:border-primary"
        />
      </label>
    </div>
  );
}
