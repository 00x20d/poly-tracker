"use client";

import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { createCheckin, updateCheckin } from "@/lib/api";
import { CHECKIN_STEPS } from "@/lib/ratings";
import type { Checkin } from "@/lib/types";
import { RatingScale } from "./RatingScale";
import { Sheet } from "./Sheet";

interface CheckinDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  checkin?: Checkin | null;
  onSaved: (checkin: Checkin) => void;
}

export function CheckinDialog({ open, onOpenChange, checkin = null, onSaved }: CheckinDialogProps) {
  const [step, setStep] = useState(0);
  const [energy, setEnergy] = useState<number | null>(checkin?.energy ?? null);
  const [drowsiness, setDrowsiness] = useState<number | null>(checkin?.drowsiness ?? null);
  const [mood, setMood] = useState<number | null>(checkin?.mood ?? null);
  const [focus, setFocus] = useState<number | null>(checkin?.focus ?? null);
  const [note, setNote] = useState(checkin?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The parent opens a fresh dialog for each check-in; reset if the same
  // instance is reused with another check-in or reopened later.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setEnergy(checkin?.energy ?? null);
    setDrowsiness(checkin?.drowsiness ?? null);
    setMood(checkin?.mood ?? null);
    setFocus(checkin?.focus ?? null);
    setNote(checkin?.note ?? "");
    setSaving(false);
    setError(null);
    // Only react to a newly opened sheet or another check-in, not to new object identities.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, checkin?.id]);

  const current = CHECKIN_STEPS[step];
  const currentValue =
    current.key === "energy" ? energy : current.key === "drowsiness" ? drowsiness : current.key === "mood" ? mood : focus;
  const hasAnyRating = energy !== null || drowsiness !== null || mood !== null || focus !== null;

  const handleRatingChange = (value: number | null) => {
    switch (current.key) {
      case "energy":
        setEnergy(value);
        break;
      case "drowsiness":
        setDrowsiness(value);
        break;
      case "mood":
        setMood(value);
        break;
      case "focus":
        setFocus(value);
        break;
    }
  };

  const save = async () => {
    if (!hasAnyRating) {
      setError("Rate at least one of the four.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        energy,
        mood,
        focus,
        drowsiness,
        note: note.trim() || null,
      };
      const saved = checkin
        ? await updateCheckin(checkin.id, { ...payload, at: checkin.at })
        : await createCheckin({ ...payload, at: Date.now() });
      onSaved(saved);
      onOpenChange(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that check-in.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={checkin ? "Edit check-in" : "Check in"}
      description="A quick check-in: energy, sleepiness, mood, focus and an optional note."
      step={step}
      steps={CHECKIN_STEPS.length}
      footer={
        <div className="flex items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((value) => Math.max(0, value - 1))}
              aria-label="Previous step"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
          )}
          {step < CHECKIN_STEPS.length - 1 ? (
            <>
              <button
                type="button"
                onClick={() => setStep((value) => value + 1)}
                disabled={currentValue === null}
                className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                Next
              </button>
              <button
                type="button"
                onClick={() => setStep((value) => value + 1)}
                className="h-11 shrink-0 rounded-xl border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Skip
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || !hasAnyRating}
              className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save check-in"}
            </button>
          )}
        </div>
      }
    >
      <p className="text-base font-semibold">{current.title}</p>
      <div className="mt-4">
        <RatingScale
          scale={current.scale}
          value={currentValue}
          onChange={handleRatingChange}
          size="lg"
          showHeader={false}
        />
      </div>
      {step === CHECKIN_STEPS.length - 1 && (
        <label className="mt-5 block space-y-2">
          <span className="text-sm font-medium">Anything to add?</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            placeholder="Optional note"
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-base outline-none focus-visible:border-primary"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}
    </Sheet>
  );
}
