import { atMinutes, minutesOfDay } from "@/lib/date";
import { asleepMin } from "@/lib/sleep";
import type { Entry } from "@/lib/types";
import {
  FALL_ASLEEP_OPTIONS,
  WAKE_OPTIONS,
  nearestBucket,
  parseMinutesText,
} from "./options";
import type { FormState, LogSleepPrefill } from "./types";

export function makeInitialForm(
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
    sleepinessBefore: entry?.sleepinessBefore ?? null,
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

export interface SleepTimes {
  startedAt: number;
  endedAt: number | null;
  durationMin: number | null;
  invalidTimes: boolean;
  onsetMin: number | null;
  wakeMin: number | null;
  asleep: number | null;
  efficiencyPct: number | null;
  awakeExceeds: boolean;
  awakeTouched: boolean;
  onsetBucket: string | null;
  wakeBucket: string | null;
  nowButtons: boolean;
  nextDisabled: boolean;
}

export function deriveSleepTimes({
  form,
  entry,
  initialStart,
  prefill,
  openedAt,
  showNowButtons,
}: {
  form: FormState;
  entry: Entry | null;
  initialStart: number | null | undefined;
  prefill: LogSleepPrefill | null;
  openedAt: number;
  showNowButtons?: boolean;
}): SleepTimes {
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
  const feelRated = form.energyAfter !== null || form.quality !== null || form.sleepinessBefore !== null;

  const nowButtons = showNowButtons ?? !entry;

  const nextDisabled =
    form.step === 0
      ? invalidTimes
      : form.step === 1
        ? form.kind !== "skipped" && (!awakeInfoSet || awakeExceeds)
        : !feelRated;

  return {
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
  };
}
