"use client";

import type { TimingConsistency } from "@/lib/consistency";
import { formatDuration } from "@/lib/date";

function ConsistencyMetric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums leading-tight">{value}</p>
      <p className="text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

function spreadValue(spreadMin: number | null): string {
  return spreadMin === null ? "—" : `±${formatDuration(Math.round(spreadMin))}`;
}

function alertValue(alertShare: number | null): string {
  return alertShare === null ? "—" : `${Math.round(alertShare * 100)}%`;
}

export function ConsistencyCard({ stats, rangeLabel }: { stats: TimingConsistency; rangeLabel: string }) {
  const missing =
    stats.core.spreadMin === null ||
    stats.nap.spreadMin === null ||
    stats.steady.alertShare === null ||
    stats.irregular.alertShare === null;

  return (
    <section
      aria-labelledby="consistency-title"
      className="rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="consistency-title" className="text-sm font-semibold">
          Start times
        </h2>
        <p className="text-xs text-muted-foreground">{rangeLabel}</p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <ConsistencyMetric
          label="Core"
          value={spreadValue(stats.core.spreadMin)}
          hint={`${stats.core.count} ${plural(stats.core.count, "sleep", "sleeps")}`}
        />
        <ConsistencyMetric
          label="Naps"
          value={spreadValue(stats.nap.spreadMin)}
          hint={`${stats.nap.count} ${plural(stats.nap.count, "nap", "naps")}`}
        />
      </div>

      <div className="mt-4 border-t border-border pt-3">
        <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          Alertness
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <ConsistencyMetric
            label="Steady"
            value={alertValue(stats.steady.alertShare)}
            hint={`${stats.steady.days} ${plural(stats.steady.days, "day", "days")}`}
          />
          <ConsistencyMetric
            label="Irregular"
            value={alertValue(stats.irregular.alertShare)}
            hint={`${stats.irregular.days} ${plural(stats.irregular.days, "day", "days")}`}
          />
        </div>
      </div>

      {missing && <p className="mt-3 text-[11px] text-muted-foreground">— = not enough data</p>}
    </section>
  );
}
