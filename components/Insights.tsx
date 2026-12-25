"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { fetchCheckins, fetchEntries, fetchSchedule } from "@/lib/api";
import { buildAlertnessHours, buildScheduleOverlay } from "@/lib/alertness";
import { buildTimingConsistency } from "@/lib/consistency";
import { addDays, dayKey } from "@/lib/date";
import { buildNapStats } from "@/lib/naps";
import { buildPlanVariance } from "@/lib/plan";
import { dayHasLog, scheduleOn, summarizeDays } from "@/lib/sleep";
import type { Checkin, Entry, ScheduleVersion } from "@/lib/types";
import { buildWeekVerdict } from "@/lib/verdict";
import { Actogram } from "./insights/Actogram";
import { AlertnessChart } from "./insights/AlertnessChart";
import { CaffeineChart } from "./insights/CaffeineChart";
import { CalendarView } from "./insights/CalendarView";
import { ChartCard, Legend } from "./insights/ChartCard";
import { ConsistencyCard } from "./insights/ConsistencyCard";
import { buildCaffeinePoints, buildEnergyPoints } from "./insights/data";
import { EmptyCard } from "./insights/EmptyCard";
import { EnergyAfterChart } from "./insights/EnergyAfterChart";
import { NapCard } from "./insights/NapCard";
import { PlanVarianceCard } from "./insights/PlanVarianceCard";
import { RANGES } from "./insights/ranges";
import type { RangeId } from "./insights/ranges";
import { RangeTabs } from "./insights/RangeTabs";
import { SleepPerDayCard } from "./insights/SleepPerDayCard";
import { WeekVerdictCard } from "./insights/VerdictCard";

export function Insights({ onOpenDay }: { onOpenDay: (dayStartMs: number) => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [checkins, setCheckins] = useState<Checkin[] | null>(null);
  const [versions, setVersions] = useState<ScheduleVersion[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const [rangeId, setRangeId] = useState<RangeId>("14");
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const loadedEntries = await fetchEntries(500);
        if (active) setEntries(loadedEntries);
      } catch (error) {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : "Could not load your entries.");
        setEntries([]);
      }
      try {
        const schedule = await fetchSchedule();
        if (active) setVersions(schedule.versions);
      } catch {
        // The charts still work without a schedule.
      }
      try {
        const loadedCheckins = await fetchCheckins(500);
        if (active) setCheckins(loadedCheckins);
      } catch {
        if (active) setCheckins([]);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (loadError) {
    return (
      <p role="alert" className="rounded-xl bg-skipped/10 px-3 py-2 text-sm text-skipped">
        {loadError}
      </p>
    );
  }

  if (entries === null || checkins === null || now === null) {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-20 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-56 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-56 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  if (entries.length === 0 && checkins.length === 0) {
    return (
      <EmptyCard
        Icon={Activity}
        title="Nothing to chart yet"
        body="Log a sleep and this fills in."
      />
    );
  }

  const todayStart = dayKey(now);
  const oldestEntryDay = entries.reduce(
    (earliest, entry) => Math.min(earliest, dayKey(entry.startedAt)),
    todayStart,
  );
  const oldestCheckinDay = checkins.reduce(
    (earliest, checkin) => Math.min(earliest, dayKey(checkin.at)),
    todayStart,
  );
  const oldestDay = Math.min(oldestEntryDay, oldestCheckinDay);
  const allDays = Math.min(400, Math.max(1, Math.round((todayStart - oldestDay) / 86_400_000) + 1));
  const selected = RANGES.find((range) => range.id === rangeId) ?? RANGES[1];
  const dayCount = selected.id === "all" ? Math.max(7, allDays) : selected.days;
  const startDay = addDays(todayStart, -(dayCount - 1));
  const days = summarizeDays(entries, versions, now, startDay, dayCount);
  const verdict = buildWeekVerdict({ entries, checkins, versions, now });
  const napStats = buildNapStats({ days, entries, versions, now });
  const planVariance = buildPlanVariance({ days, entries, versions, now });
  const consistency = buildTimingConsistency({ days, entries, checkins, versions, now });

  // Energy after sleep uses every rated sleep, not only the selected window.
  const energy = buildEnergyPoints(entries);

  const windowStart = days[0]?.key ?? 0;
  const windowEntries = entries.filter((entry) => entry.startedAt >= windowStart);
  const loggedSleepDays = days.filter((day) => day.logged > 0).length;
  const missingDaysInRange = days.some((day) => !dayHasLog(day));
  const skippedOnlyDays = days.some((day) => day.logged === 0 && day.skipped > 0);
  const hasPlan = versions.some((version) => version.blocks.length > 0);

  const caffeine = buildCaffeinePoints(windowEntries);
  const alertnessHours = buildAlertnessHours(entries, checkins, windowStart, now);
  const hasAlertness = alertnessHours.some((hour) => hour.count > 0);
  const scheduleOverlay = buildScheduleOverlay(scheduleOn(versions, todayStart));
  const rangeLabel =
    selected.id === "all"
      ? `all ${allDays} ${allDays === 1 ? "day" : "days"}`
      : `last ${dayCount} days`;

  return (
    <div className="space-y-6">
      <WeekVerdictCard verdict={verdict} />

      <RangeTabs rangeId={rangeId} onSelect={setRangeId} />

      <div className="lg:columns-2 lg:gap-6 [&>section]:mb-6 [&>section]:break-inside-avoid [&>section:last-child]:mb-0">
        <NapCard stats={napStats} rangeLabel={rangeLabel} />

        <SleepPerDayCard
          days={days}
          hasPlan={hasPlan}
          rangeLabel={rangeLabel}
          loggedSleepDays={loggedSleepDays}
          missingDaysInRange={missingDaysInRange}
          skippedOnlyDays={skippedOnlyDays}
        />

        <PlanVarianceCard stats={planVariance} rangeLabel={rangeLabel} />

        <ConsistencyCard stats={consistency} rangeLabel={rangeLabel} />

        <ChartCard title="Calendar">
          <CalendarView versions={versions} now={now} onOpenDay={onOpenDay} />
        </ChartCard>

        <ChartCard title="Actogram">
          <Actogram days={days} entries={entries} />
        </ChartCard>

        <ChartCard title="Alertness by hour" note={rangeLabel}>
          {!hasAlertness ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Rate how sleepy you were before sleep in a sleep log to see this.
            </p>
          ) : (
            <>
              <div className="h-52">
                <AlertnessChart hours={alertnessHours} bands={scheduleOverlay.bands} />
              </div>
              <Legend
                items={[
                  { label: "Hourly average", className: "bg-foreground" },
                  ...(scheduleOverlay.blocks.some((block) => block.kind === "core")
                    ? [{ label: "Core block", className: "bg-core" }]
                    : []),
                  ...(scheduleOverlay.blocks.some((block) => block.kind === "nap")
                    ? [{ label: "Nap block", className: "bg-nap" }]
                    : []),
                ]}
              />
              <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
                {scheduleOverlay.blocks.length > 0
                  ? `Bands show the schedule active today: ${scheduleOverlay.blocks
                      .map((block) => `${block.label} ${block.timeLabel}`)
                      .join(" · ")}`
                  : "Add sleep blocks in Settings to overlay your schedule."}
              </p>
            </>
          )}
        </ChartCard>

        <ChartCard title="Caffeine vs Sleep Onset">
          {caffeine.core.length + caffeine.nap.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Log caffeine and Sleep Onset to see this.
            </p>
          ) : (
            <>
              <div className="h-52">
                <CaffeineChart core={caffeine.core} nap={caffeine.nap} />
              </div>
              <Legend
                items={[
                  { label: "Core", className: "bg-core" },
                  { label: "Nap", className: "bg-nap" },
                ]}
              />
            </>
          )}
        </ChartCard>

        <ChartCard title="Energy after sleep">
          {energy.core.length + energy.nap.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Add an “Energy after” rating to see this.
            </p>
          ) : (
            <>
              <div className="h-52">
                <EnergyAfterChart core={energy.core} nap={energy.nap} />
              </div>
              <Legend
                items={[
                  { label: "Core", className: "bg-core" },
                  { label: "Nap", className: "bg-nap" },
                ]}
              />
            </>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

export default Insights;
