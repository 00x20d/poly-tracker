"use client";

import { formatMinutes } from "@/lib/date";
import type { NapStats } from "@/lib/naps";
import { Legend } from "./ChartCard";
import { NapTrendChart } from "./NapTrendChart";

function percent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function NapMetric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums leading-tight">{value}</p>
      <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

function sleepWord(count: number): string {
  return count === 1 ? "sleep" : "sleeps";
}

function napWord(count: number): string {
  return count === 1 ? "nap" : "naps";
}

export function NapCard({ stats, rangeLabel }: { stats: NapStats; rangeLabel: string }) {
  const hasData = stats.napCount > 0 || stats.slots.length > 0;
  const hasTrend = stats.trend.some((point) => point.onsetMin !== null || point.wakeEnergy !== null);
  const wakeHint =
    stats.avgWakeEnergy === null
      ? "not rated yet"
      : stats.energyDelta !== null
        ? `${stats.energyDelta >= 0 ? "+" : ""}${stats.energyDelta.toFixed(1)} vs before · ${stats.energyPairs} ${napWord(stats.energyPairs)}`
        : `after ${stats.wakeCount} ${napWord(stats.wakeCount)}`;
  const successHint =
    stats.opportunities === 0
      ? "no completed slots"
      : `${stats.slept} of ${stats.opportunities} scheduled`;
  const onsetHint =
    stats.medianOnsetMin === null
      ? "not logged yet"
      : `median · ${stats.onsetCount} ${sleepWord(stats.onsetCount)}`;

  return (
    <section aria-labelledby="nap-card-title" className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="nap-card-title" className="text-sm font-semibold">
          Naps
        </h2>
        <p className="text-xs text-muted-foreground">{rangeLabel}</p>
      </div>

      {!hasData ? (
        <p className="mt-3 rounded-xl border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
          {stats.hasScheduleNaps
            ? "No completed nap slots on logged days in this range. Only days with a log count."
            : "No naps in this range. Add a nap in Settings to track sleep by slot."}
        </p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <NapMetric label="Fell asleep" value={percent(stats.successRate)} hint={successHint} />
            <NapMetric
              label="Time to fall asleep"
              value={stats.medianOnsetMin === null ? "—" : `${Math.round(stats.medianOnsetMin)} min`}
              hint={onsetHint}
            />
            <NapMetric
              label="Wake energy"
              value={stats.avgWakeEnergy === null ? "—" : `${stats.avgWakeEnergy.toFixed(1)}/5`}
              hint={wakeHint}
            />
          </div>

          {stats.slots.length > 0 ? (
            <div className="mt-4 space-y-2 border-t border-border pt-3">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  By scheduled slot
                </h3>
                <p className="text-[10px] text-muted-foreground">success · timing · wake energy</p>
              </div>
              <ul className="space-y-2">
                {stats.slots.map((slot) => (
                  <li key={slot.key} className="rounded-xl border border-border px-3 py-2.5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-nap" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {slot.label}
                          <span className="font-normal text-muted-foreground">
                            {" · "}
                            {formatMinutes(slot.startMin)}–{formatMinutes(slot.startMin + slot.durationMin)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                          {slot.medianOnsetMin === null
                            ? "Time to fall asleep not logged"
                            : `Median ${Math.round(slot.medianOnsetMin)} min to fall asleep`}
                          {slot.avgWakeEnergy === null
                            ? ""
                            : ` · wake energy ${slot.avgWakeEnergy.toFixed(1)}/5`}
                        </p>
                      </div>
                      <div className="w-16 shrink-0 text-right">
                        <p className="text-sm font-semibold tabular-nums leading-tight">
                          {percent(slot.successRate)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {slot.slept} of {slot.opportunities}
                        </p>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <div
                            className="h-full rounded-full bg-nap"
                            style={{ width: `${Math.round((slot.successRate ?? 0) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-muted-foreground">
                Only days with a log count.
                {stats.unloggedDays > 0
                  ? ` ${stats.unloggedDays} unlogged ${stats.unloggedDays === 1 ? "day" : "days"} left out.`
                  : ""}
              </p>
            </div>
          ) : (
            <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
              {stats.hasScheduleNaps
                ? "No completed scheduled nap slots on logged days in this range."
                : "No scheduled naps in this range. Add a nap in Settings to see success by slot."}
            </p>
          )}

          {hasTrend ? (
            <div className="mt-4 border-t border-border pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Trend
              </h3>
              <div className="mt-2 h-40">
                <NapTrendChart points={stats.trend} />
              </div>
              <Legend
                items={[
                  { label: "Time to fall asleep (min)", className: "bg-nap" },
                  { label: "Wake energy (1–5)", className: "bg-primary" },
                ]}
              />
            </div>
          ) : (
            stats.napCount > 0 && (
              <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
                Log time to fall asleep and wake energy to see nap quality trends.
              </p>
            )
          )}
        </>
      )}
    </section>
  );
}
