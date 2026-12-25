"use client";

import { formatDuration } from "@/lib/date";
import { VERDICT_DAY_COUNT } from "@/lib/verdict";
import type { WeekVerdict } from "@/lib/verdict";

function VerdictOutcome({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums leading-tight">{value}</p>
      <p className="text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

export function WeekVerdictCard({ verdict }: { verdict: WeekVerdict }) {
  const sleepHint =
    verdict.avgSleepMin === null
      ? "no sleep logged yet"
      : `on ${verdict.sleepDays} of ${VERDICT_DAY_COUNT} days`;
  const alertHint =
    verdict.checkinCount === 0
      ? "no rated check-ins yet"
      : `${verdict.alertCount} of ${verdict.checkinCount} check-ins rated Alert or Fine`;
  const onsetHint =
    verdict.onsetCount === 0
      ? "not logged yet"
      : `on ${verdict.onsetCount} ${verdict.onsetCount === 1 ? "sleep" : "sleeps"}`;

  return (
    <section
      aria-labelledby="week-verdict-title"
      className="rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="week-verdict-title" className="text-sm font-semibold">
          Week verdict
        </h2>
        <p className="text-xs text-muted-foreground">Last {VERDICT_DAY_COUNT} full days</p>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <VerdictOutcome
          label="Sleep per day"
          value={verdict.avgSleepMin === null ? "—" : formatDuration(Math.round(verdict.avgSleepMin))}
          hint={sleepHint}
        />
        <VerdictOutcome
          label="Alert on check-ins"
          value={verdict.alertShare === null ? "—" : `${Math.round(verdict.alertShare * 100)}%`}
          hint={alertHint}
        />
        <VerdictOutcome
          label="Time to fall asleep"
          value={verdict.avgOnsetMin === null ? "—" : `${Math.round(verdict.avgOnsetMin)} min`}
          hint={onsetHint}
        />
      </div>
      <p className="mt-4 border-t border-border pt-3 text-sm">{verdict.weakSpot}</p>
    </section>
  );
}
