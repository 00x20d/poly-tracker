"use client";

import { formatDuration } from "@/lib/date";
import type { PlanVariance } from "@/lib/plan";

function PlanMetric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums leading-tight">{value}</p>
      <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

function leftOutText(stats: PlanVariance): string | null {
  const parts: string[] = [];
  if (stats.unloggedDays > 0) {
    parts.push(`${stats.unloggedDays} unlogged ${plural(stats.unloggedDays, "day", "days")}`);
  }
  if (stats.unloggedSlots > 0) {
    parts.push(`${stats.unloggedSlots} unlogged ${plural(stats.unloggedSlots, "slot", "slots")}`);
  }
  return parts.length > 0 ? parts.join(" and ") : null;
}

export function PlanVarianceCard({ stats, rangeLabel }: { stats: PlanVariance; rangeLabel: string }) {
  const hasData = stats.plannedSlots > 0 || stats.extraMin > 0;
  const leftOut = leftOutText(stats);
  const shortHint =
    stats.plannedSlots === 0
      ? "no planned blocks logged"
      : stats.shortDays === 0
        ? "all logged blocks met plan"
        : `${stats.shortDays} of ${stats.loggedDays} logged ${plural(stats.loggedDays, "day", "days")} short`;
  const extraParts: string[] = [];
  if (stats.extraSleepCount > 0) {
    extraParts.push(`${stats.extraSleepCount} extra ${plural(stats.extraSleepCount, "sleep", "sleeps")}`);
  }
  if (stats.longSlotCount > 0) {
    extraParts.push(`${stats.longSlotCount} long ${plural(stats.longSlotCount, "block", "blocks")}`);
  }
  const extraHint = extraParts.length > 0 ? extraParts.join(" · ") : "none logged";
  const noLogHint =
    stats.unloggedDays > 0
      ? stats.unloggedSlots > 0
        ? `left out · +${stats.unloggedSlots} unlogged ${plural(stats.unloggedSlots, "slot", "slots")}`
        : "left out, not counted as zero"
      : stats.unloggedSlots > 0
        ? `${stats.unloggedSlots} unlogged ${plural(stats.unloggedSlots, "slot", "slots")} left out`
        : "nothing left out";

  return (
    <section
      aria-labelledby="plan-variance-title"
      className="rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="plan-variance-title" className="text-sm font-semibold">
          Plan vs actual
        </h2>
        <p className="text-xs text-muted-foreground">{rangeLabel}</p>
      </div>

      {!stats.hasSchedule ? (
        <p className="mt-3 rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          Add sleep blocks in Settings to compare plan and actual.
        </p>
      ) : !hasData ? (
        <p className="mt-3 rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          No planned blocks logged in this range.{leftOut ? ` ${leftOut} left out.` : ""}
        </p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <PlanMetric
              label="Under plan"
              value={stats.plannedSlots === 0 ? "—" : formatDuration(stats.shortMin)}
              hint={shortHint}
            />
            <PlanMetric label="Extra sleep" value={formatDuration(stats.extraMin)} hint={extraHint} />
            <PlanMetric
              label="No log"
              value={`${stats.unloggedDays} ${plural(stats.unloggedDays, "day", "days")}`}
              hint={noLogHint}
            />
          </div>

          <p className="mt-4 border-t border-border pt-3 text-[11px] leading-snug text-muted-foreground">
            Plan is time in bed. Compares planned blocks you logged or skipped with logged time in bed.
            Extra sleep stays separate and never offsets a shortfall. Missing logs count as missing, not
            zero.
            {stats.skippedSlots > 0 ? ` Skipped blocks (${stats.skippedSlots}) count as 0.` : ""}
          </p>
        </>
      )}
    </section>
  );
}
