"use client";

import { useEffect, useState } from "react";
import { minutesOfDay } from "@/lib/date";
import { Sheet } from "./Sheet";
import { persistSleepEntry } from "./log-sleep/actions";
import { DialogFooter } from "./log-sleep/DialogFooter";
import { StepDetails } from "./log-sleep/StepDetails";
import { StepFeel } from "./log-sleep/StepFeel";
import { StepSleep } from "./log-sleep/StepSleep";
import { StepWindow } from "./log-sleep/StepWindow";
import { deriveSleepTimes, makeInitialForm } from "./log-sleep/form";
import { STEPS } from "./log-sleep/options";
import type { FormState, LogSleepDialogProps } from "./log-sleep/types";

export type { LogSleepPrefill } from "./log-sleep/types";

export function LogSleepDialog({
  open,
  onOpenChange,
  initialStart,
  prefill = null,
  entry = null,
  openedAt,
  showNowButtons,
  onSaved,
  onQueued,
}: LogSleepDialogProps) {
  const [form, setForm] = useState<FormState>(() =>
    makeInitialForm(entry, initialStart, prefill, openedAt),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The parent opens this sheet with a fresh key. Also handle a reused instance
  // so another entry (or a later visit) never inherits stale form values.
  useEffect(() => {
    if (!open) return;
    setForm(makeInitialForm(entry, initialStart, prefill, openedAt));
    setSaving(false);
    setError(null);
    // Entry contents are fixed while the sheet is open; reset only on a new launch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entry?.id, openedAt, initialStart, prefill?.kind, prefill?.start, prefill?.end]);

  const patch = (changes: Partial<FormState>) => setForm((previous) => ({ ...previous, ...changes }));

  const times = deriveSleepTimes({
    form,
    entry,
    initialStart,
    prefill,
    openedAt,
    showNowButtons,
  });
  const {
    startedAt,
    endedAt,
    durationMin,
    invalidTimes,
    onsetMin,
    wakeMin,
    asleep,
    efficiencyPct,
    awakeExceeds,
    awakeTouched,
    onsetBucket,
    wakeBucket,
    nowButtons,
    nextDisabled,
  } = times;
  const stepInfo = STEPS[form.step];

  const save = async ({ skipDetails = false }: { skipDetails?: boolean } = {}) => {
    if (invalidTimes) {
      setError("That sleep is longer than a day — check the times.");
      return;
    }
    if (awakeExceeds) {
      setError("Time awake can't exceed the time in bed.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await persistSleepEntry({
        entry,
        initialStart,
        form,
        startedAt,
        endedAt,
        durationMin,
        onsetMin,
        wakeMin,
        skipDetails,
        onSaved,
        onQueued,
        onOpenChange,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that.");
    } finally {
      setSaving(false);
    }
  };

  const jumpToStep = (nextStep: number) => {
    patch({ step: Math.max(0, Math.min(STEPS.length - 1, nextStep)) });
  };

  const skipStep = () => {
    if (form.step === 1) {
      setError(null);
      patch({ noSleep: false, onsetText: "", wakeText: "" });
    } else {
      setError(null);
      patch({ energyAfter: null, quality: null, sleepinessBefore: null });
    }
    jumpToStep(form.step + 1);
  };

  const quickWakeUp = () => {
    const nowMin = minutesOfDay(Date.now());
    const duration = form.kind === "core" ? 90 : 25;
    patch({
      timeTouched: true,
      endMin: nowMin,
      startMin: (nowMin - duration + 1440) % 1440,
    });
  };

  const quickStartNow = () => {
    const nowMin = minutesOfDay(Date.now());
    const duration = form.kind === "core" ? 90 : 25;
    patch({
      timeTouched: true,
      startMin: nowMin,
      endMin: (nowMin + duration) % 1440,
    });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Edit entry" : "Log sleep"}
      description="A four-step sleep log: the sleep window, how it went, how you feel, and optional details."
      step={form.step}
      steps={STEPS.length}
      size="lg"
      footer={
        <DialogFooter
          step={form.step}
          nextDisabled={nextDisabled}
          saving={saving}
          entry={entry}
          invalidTimes={invalidTimes}
          awakeExceeds={awakeExceeds}
          onBack={() => jumpToStep(form.step - 1)}
          onNext={() => jumpToStep(form.step + 1)}
          onSkip={skipStep}
          onSave={() => void save()}
          onSaveSkip={() => void save({ skipDetails: true })}
        />
      }
    >
      <p className="text-base font-semibold">{stepInfo.title}</p>

      {form.step === 0 && (
        <StepWindow
          form={form}
          patch={patch}
          startedAt={startedAt}
          endedAt={endedAt}
          durationMin={durationMin}
          invalidTimes={invalidTimes}
          asleep={asleep}
          efficiencyPct={efficiencyPct}
          awakeTouched={awakeTouched}
          nowButtons={nowButtons}
          quickWakeUp={quickWakeUp}
          quickStartNow={quickStartNow}
        />
      )}

      {form.step === 1 && (
        <StepSleep
          kind={form.kind}
          onsetBucket={onsetBucket}
          wakeBucket={wakeBucket}
          onsetText={form.onsetText}
          wakeText={form.wakeText}
          awakeExceeds={awakeExceeds}
          patch={patch}
        />
      )}

      {form.step === 2 && <StepFeel form={form} patch={patch} />}

      {form.step === 3 && <StepDetails form={form} patch={patch} />}

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}
    </Sheet>
  );
}
