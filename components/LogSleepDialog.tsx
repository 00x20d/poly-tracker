"use client";

import { useEffect, useRef, useState, type UIEvent } from "react";
import { ChevronLeft } from "lucide-react";
import { createEntry, isOfflineError, updateEntry } from "@/lib/api";
import { atMinutes, formatClock, formatDuration, minutesOfDay, pad2 } from "@/lib/date";
import { SCALES } from "@/lib/ratings";
import { addToOutbox, outboxEntry } from "@/lib/outbox";
import { asleepMin } from "@/lib/sleep";
import type { Entry, EntryInput, SleepKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { RatingScale } from "./RatingScale";
import { Sheet } from "./Sheet";

export interface LogSleepPrefill {
  kind: SleepKind;
  start: number;
  end?: number | null;
}

interface LogSleepDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialStart?: number | null;
  prefill?: LogSleepPrefill | null;
  entry?: Entry | null;
  openedAt: number;
  showNowButtons?: boolean;
  onSaved: (entry: Entry) => void;
  onQueued?: (entry: Entry) => void;
}

const HOUR_VALUES = Array.from({ length: 24 }, (_, index) => index);
const MINUTE_VALUES = Array.from({ length: 60 }, (_, index) => index);

const SLEEP_TYPES: { value: SleepKind; label: string }[] = [
  { value: "core", label: "Core sleep" },
  { value: "nap", label: "Nap" },
  { value: "skipped", label: "Skipped" },
];

const STEPS = [
  { key: "window", title: "When was it?" },
  { key: "sleep", title: "How did the sleep go?" },
  { key: "feel", title: "How do you feel?" },
  { key: "more", title: "Anything else?" },
] as const;

interface MinuteOption {
  value: string;
  label: string;
  minutes: number | null;
}

const FALL_ASLEEP_OPTIONS: MinuteOption[] = [
  { value: "fast", label: "Fast", minutes: 5 },
  { value: "while", label: "A while", minutes: 15 },
  { value: "ages", label: "Ages", minutes: 30 },
  { value: "none", label: "No sleep", minutes: null },
];

const WAKE_OPTIONS: MinuteOption[] = [
  { value: "none", label: "None", minutes: 0 },
  { value: "once", label: "Once", minutes: 5 },
  { value: "twice", label: "Twice", minutes: 12 },
  { value: "three", label: "3+", minutes: 20 },
];

function nearestBucket(options: MinuteOption[], minutes: number | null): string | null {
  if (minutes === null) return null;
  let best: string | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const option of options) {
    if (option.minutes === null) continue;
    const distance = Math.abs(option.minutes - minutes);
    if (distance < bestDistance) {
      best = option.value;
      bestDistance = distance;
    }
  }
  return best;
}

function parseMinutesText(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

/* -------------------------------------------------------------------------- */
/* Wheel picker                                                               */
/* -------------------------------------------------------------------------- */

function WheelColumn({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: number[];
  value: number;
  onChange: (value: number) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const scrollingRef = useRef(false);

  useEffect(() => {
    const list = listRef.current;
    if (!list || scrollingRef.current) return;
    const top = 44 * Math.max(0, values.indexOf(value));
    if (Math.abs(list.scrollTop - top) > 1) list.scrollTo({ top, behavior: "auto" });
  }, [value, values]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const commit = (scrollTop: number) => {
    const index = Math.min(Math.max(Math.round(scrollTop / 44), 0), values.length - 1);
    const next = values[index];
    if (next !== value) onChange(next);
  };

  const move = (direction: number) => {
    const index = Math.min(Math.max(values.indexOf(value) + direction, 0), values.length - 1);
    onChange(values[index]);
  };

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    scrollingRef.current = true;
    const list = event.currentTarget;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      scrollingRef.current = false;
      commit(list.scrollTop);
    }, 110);
    commit(list.scrollTop);
  };

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          move(1);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          move(-1);
        }
      }}
      onScroll={handleScroll}
      className="no-scrollbar h-full w-12 snap-y snap-mandatory overflow-y-scroll overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div style={{ height: 44 }} aria-hidden />
      {values.map((option) => {
        const selected = option === value;
        return (
          <div
            key={option}
            role="option"
            aria-selected={selected}
            className={cn(
              "flex snap-center items-center justify-center tabular-nums transition-colors",
              selected ? "text-2xl font-semibold text-foreground" : "text-xl text-muted-foreground/50",
            )}
            style={{ height: 44 }}
          >
            {pad2(option)}
          </div>
        );
      })}
      <div style={{ height: 44 }} aria-hidden />
    </div>
  );
}

function TimeWheel({
  label,
  minutes,
  onChange,
}: {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
}) {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = ((minutes % 60) + 60) % 60;

  return (
    <div className="flex items-center gap-0.5" style={{ height: 132 }}>
      <WheelColumn
        label={`${label} hour`}
        values={HOUR_VALUES}
        value={hour}
        onChange={(nextHour) => onChange(60 * nextHour + minute)}
      />
      <span className="text-lg text-muted-foreground" aria-hidden>
        :
      </span>
      <WheelColumn
        label={`${label} minute`}
        values={MINUTE_VALUES}
        value={minute}
        onChange={(nextMinute) => onChange(60 * hour + nextMinute)}
      />
    </div>
  );
}

function TimeField({
  label,
  minutes,
  onChange,
  caption,
}: {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
  caption: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-border/70 bg-muted/30 px-2 pb-1.5 pt-2">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <div className="relative mt-1">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/2 h-11 -translate-y-1/2 rounded-lg bg-muted"
        />
        <div className="relative z-10">
          <TimeWheel label={label} minutes={minutes} onChange={onChange} />
        </div>
      </div>
      <p className="mt-1 text-xs tabular-nums text-muted-foreground">{caption}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Small form controls                                                        */
/* -------------------------------------------------------------------------- */

function OptionGrid({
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

function ExactMinutes({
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

/* -------------------------------------------------------------------------- */
/* Dialog state                                                               */
/* -------------------------------------------------------------------------- */

interface FormState {
  step: number;
  kind: SleepKind;
  startMin: number;
  endMin: number;
  timeTouched: boolean;
  quality: number | null;
  energyBefore: number | null;
  energyAfter: number | null;
  mood: number | null;
  focus: number | null;
  easeOfSleep: number | null;
  noSleep: boolean;
  onsetText: string;
  wakeText: string;
  caffeineText: string;
  substances: string;
  notes: string;
}

function makeInitialForm(
  entry: Entry | null,
  initialStart: number | null | undefined,
  prefill: LogSleepPrefill | null,
  openedAt: number,
): FormState {
  const startForWheel = entry?.startedAt ?? initialStart ?? prefill?.start ?? openedAt - 30 * 60_000;
  const endForWheel =
    entry?.endedAt ?? (entry ? entry.startedAt + 30 * 60_000 : null) ?? prefill?.end ?? openedAt;
  const noSleep = Boolean(
    entry &&
      entry.durationMin !== null &&
      entry.durationMin > 0 &&
      entry.onsetMin === entry.durationMin,
  );
  const onsetText =
    noSleep || entry?.onsetMin === null || entry?.onsetMin === undefined ? "" : String(entry.onsetMin);
  const wakeText = entry?.wakeMin === null || entry?.wakeMin === undefined ? "" : String(entry.wakeMin);
  const caffeineText =
    entry?.caffeineMg !== null && entry?.caffeineMg !== undefined ? String(entry.caffeineMg) : "";

  return {
    step: 0,
    kind: entry?.kind ?? prefill?.kind ?? "nap",
    startMin: minutesOfDay(startForWheel),
    endMin: minutesOfDay(endForWheel),
    timeTouched: Boolean(entry),
    quality: entry?.quality ?? null,
    energyBefore: entry?.energyBefore ?? null,
    energyAfter: entry?.energyAfter ?? null,
    mood: entry?.mood ?? null,
    focus: entry?.focus ?? null,
    easeOfSleep: entry?.easeOfSleep ?? null,
    noSleep,
    onsetText,
    wakeText,
    caffeineText,
    substances: entry?.substances ?? "",
    notes: entry?.notes ?? "",
  };
}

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

  /* ----------------------------- Derived values ---------------------------- */

  const startAnchor = entry?.startedAt ?? initialStart ?? prefill?.start ?? openedAt;
  let startedAt = atMinutes(startAnchor, form.startMin, false);
  if (startedAt > openedAt + 3_600_000) startedAt -= 86_400_000;

  const endedAt = form.kind === "skipped" ? null : atMinutes(startedAt, form.endMin, true);
  const durationMin = endedAt === null ? null : Math.round((endedAt - startedAt) / 60_000);
  const invalidTimes = durationMin !== null && (durationMin <= 0 || durationMin > 1440);

  const onsetMin = parseMinutesText(form.onsetText);
  const wakeMin = parseMinutesText(form.wakeText);

  const asleep = form.noSleep
    ? durationMin === null
      ? null
      : 0
    : asleepMin(durationMin, onsetMin, wakeMin);
  const efficiencyPct =
    durationMin !== null && durationMin > 0 && asleep !== null
      ? Math.round((asleep / durationMin) * 100)
      : null;

  const awakeExceeds =
    !form.noSleep &&
    durationMin !== null &&
    (onsetMin ?? 0) + (wakeMin ?? 0) > durationMin;
  const awakeTouched = form.noSleep || onsetMin !== null || wakeMin !== null;

  const onsetBucket = form.noSleep ? "none" : nearestBucket(FALL_ASLEEP_OPTIONS, onsetMin);
  const wakeBucket = nearestBucket(WAKE_OPTIONS, wakeMin);
  const awakeInfoSet = form.kind === "skipped" || onsetBucket !== null || wakeBucket !== null;
  const feelRated = form.energyAfter !== null || form.quality !== null;

  const nowButtons = showNowButtons ?? !entry;
  const stepInfo = STEPS[form.step];

  const nextDisabled =
    form.step === 0
      ? invalidTimes
      : form.step === 1
        ? form.kind !== "skipped" && (!awakeInfoSet || awakeExceeds)
        : !feelRated;

  /* --------------------------------- Actions -------------------------------- */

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
      const payload: EntryInput = {
        kind: form.kind,
        startedAt,
        endedAt,
        onsetMin: form.noSleep ? durationMin : onsetMin,
        wakeMin: form.noSleep ? 0 : wakeMin,
        quality: form.quality,
        energyBefore: skipDetails ? null : form.energyBefore,
        energyAfter: form.energyAfter,
        mood: skipDetails ? null : form.mood,
        focus: skipDetails ? null : form.focus,
        easeOfSleep: skipDetails ? null : form.easeOfSleep,
        caffeineMg:
          skipDetails || form.caffeineText.trim() === "" ? null : Number(form.caffeineText.trim()),
        substances: skipDetails ? null : form.substances.trim() || null,
        notes: skipDetails ? null : form.notes.trim() || null,
        source: entry ? entry.source : initialStart ? "timer" : "manual",
      };

      if (entry) {
        onSaved(await updateEntry(entry.id, payload));
        onOpenChange(false);
        return;
      }

      try {
        onSaved(await createEntry(payload));
        onOpenChange(false);
      } catch (caught) {
        if (!onQueued || !isOfflineError(caught)) throw caught;
        const record = await addToOutbox(payload);
        onQueued(outboxEntry(record));
        onOpenChange(false);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save that.");
    } finally {
      setSaving(false);
    }
  };

  const jumpToStep = (nextStep: number) => {
    patch({ step: Math.max(0, Math.min(STEPS.length - 1, nextStep)) });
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

  /* --------------------------------- Render -------------------------------- */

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
        <div className="flex items-center gap-2">
          {form.step > 0 && (
            <button
              type="button"
              onClick={() => jumpToStep(form.step - 1)}
              aria-label="Previous step"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
          )}
          {form.step < STEPS.length - 1 ? (
            <>
              <button
                type="button"
                onClick={() => jumpToStep(form.step + 1)}
                disabled={nextDisabled}
                className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                Next
              </button>
              {form.step >= 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (form.step === 1) {
                      setError(null);
                      patch({ noSleep: false, onsetText: "", wakeText: "" });
                    } else {
                      setError(null);
                      patch({ energyAfter: null, quality: null });
                    }
                    jumpToStep(form.step + 1);
                  }}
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
                onClick={() => void save()}
                disabled={saving || invalidTimes || awakeExceeds}
                className="h-11 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
              >
                {saving ? "Saving…" : entry ? "Save changes" : "Save entry"}
              </button>
              <button
                type="button"
                onClick={() => void save({ skipDetails: true })}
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
      }
    >
      <p className="text-base font-semibold">{stepInfo.title}</p>

      {/* Step 1 — when was it? */}
      {form.step === 0 && (
        <>
          <div role="group" aria-label="Sleep type" className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
            {SLEEP_TYPES.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={form.kind === option.value}
                onClick={() => {
                  const nextKind = option.value;
                  patch({
                    kind: nextKind,
                    ...(nextKind === "skipped" || form.timeTouched
                      ? {}
                      : { endMin: (form.startMin + (nextKind === "core" ? 90 : 25)) % 1440 }),
                  });
                }}
                className={cn(
                  "h-10 rounded-lg text-sm font-medium transition-colors",
                  form.kind === option.value
                    ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                    : "text-muted-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {form.kind === "skipped" ? (
            <p className="mt-4 rounded-xl bg-muted px-3 py-3 text-xs text-muted-foreground">
              No sleep recorded.
            </p>
          ) : (
            <div className="mt-5">
              <div className="flex items-center justify-center gap-2.5">
                <TimeField
                  label="Start"
                  minutes={form.startMin}
                  onChange={(value) => patch({ timeTouched: true, startMin: value })}
                  caption={formatClock(startedAt)}
                />
                <span className="text-sm text-muted-foreground" aria-hidden>
                  →
                </span>
                <TimeField
                  label="End"
                  minutes={form.endMin}
                  onChange={(value) => patch({ timeTouched: true, endMin: value })}
                  caption={endedAt ? formatClock(endedAt) : "—"}
                />
              </div>

              <div className="mt-4 rounded-xl bg-muted/60 px-3 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-muted-foreground">
                    {efficiencyPct === null ? "Duration" : form.noSleep ? "Recorded" : "Time in bed"}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {invalidTimes ? "Check times" : formatDuration(durationMin)}
                  </span>
                </div>
                {efficiencyPct !== null && awakeTouched && !invalidTimes && (
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">Asleep</span>
                    <span className="text-sm font-semibold tabular-nums">
                      {form.noSleep ? "Didn't sleep · 0m" : `${formatDuration(asleep)} · ${efficiencyPct}%`}
                    </span>
                  </div>
                )}
                {invalidTimes && (
                  <p className="mt-1 text-[11px] text-skipped">
                    Check the start and end times — a sleep must be between 1 minute and 24 hours.
                  </p>
                )}
              </div>

              {nowButtons && (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={quickWakeUp}
                    className="h-10 flex-1 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted"
                  >
                    Just woke up
                  </button>
                  <button
                    type="button"
                    onClick={quickStartNow}
                    className="h-10 flex-1 rounded-xl border border-border text-sm font-medium transition-colors hover:bg-muted"
                  >
                    Starting now
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Step 2 — how did the sleep go? */}
      {form.step === 1 &&
        (form.kind === "skipped" ? (
          <p className="mt-4 rounded-xl bg-muted px-3 py-3 text-xs text-muted-foreground">
            No sleep recorded — nothing to rate here.
          </p>
        ) : (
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
                value={form.onsetText}
                onChange={(value) => patch({ noSleep: false, onsetText: value })}
                presets={[0, 5, 10, 20]}
              />
              <ExactMinutes
                label="Exact awake time"
                hint="overrides the bucket"
                value={form.wakeText}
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
        ))}

      {/* Step 3 — how do you feel? */}
      {form.step === 2 && (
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
        </div>
      )}

      {/* Step 4 — anything else? */}
      {form.step === 3 && (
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
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
          {error}
        </p>
      )}
    </Sheet>
  );
}
