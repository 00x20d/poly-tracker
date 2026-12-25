"use client";

import { ChevronLeft } from "lucide-react";
import type { Entry } from "@/lib/types";
import { STEPS } from "./options";

export function DialogFooter({
  step,
  nextDisabled,
  saving,
  entry,
  invalidTimes,
  awakeExceeds,
  onBack,
  onNext,
  onSkip,
  onSave,
  onSaveSkip,
}: {
  step: number;
  nextDisabled: boolean;
  saving: boolean;
  entry: Entry | null;
  invalidTimes: boolean;
  awakeExceeds: boolean;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
  onSave: () => void;
  onSaveSkip: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      {step > 0 && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Previous step"
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
      )}
      {step < STEPS.length - 1 ? (
        <>
          <button
            type="button"
            onClick={onNext}
            disabled={nextDisabled}
            className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            Next
          </button>
          {step >= 1 && (
            <button
              type="button"
              onClick={onSkip}
              className="h-11 shrink-0 rounded-xl border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Skip
            </button>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={onSave}
            disabled={saving || invalidTimes || awakeExceeds}
            className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
          >
            {saving ? "Saving…" : entry ? "Save changes" : "Save entry"}
          </button>
          <button
            type="button"
            onClick={onSaveSkip}
            disabled={saving || invalidTimes || awakeExceeds}
            aria-label={
              entry ? "Skip the extra details and save changes" : "Skip the extra details and save"
            }
            className="h-11 shrink-0 rounded-xl border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            Skip
          </button>
        </>
      )}
    </div>
  );
}
