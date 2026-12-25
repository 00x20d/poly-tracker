"use client";

import type { DailySummary } from "@/lib/types";
import { ChartCard } from "./ChartCard";
import { SleepPerDayChart } from "./SleepPerDayChart";

export function SleepPerDayCard({
  days,
  hasPlan,
  rangeLabel,
  loggedSleepDays,
  missingDaysInRange,
  skippedOnlyDays,
}: {
  days: DailySummary[];
  hasPlan: boolean;
  rangeLabel: string;
  loggedSleepDays: number;
  missingDaysInRange: boolean;
  skippedOnlyDays: boolean;
}) {
  return (
    <ChartCard
      title="Sleep per day"
      note={hasPlan ? `dashed = planned time in bed · ${rangeLabel}` : rangeLabel}
    >
      {loggedSleepDays === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No sleep logged in this window.</p>
      ) : (
        <>
          <div className="h-48">
            <SleepPerDayChart days={days} />
          </div>
          {(missingDaysInRange || skippedOnlyDays) && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              {[
                missingDaysInRange ? "Hollow dot = no log." : null,
                skippedOnlyDays ? "Filled dot = skipped only." : null,
                missingDaysInRange ? "Missing days do not count as zero sleep." : null,
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
          )}
        </>
      )}
    </ChartCard>
  );
}
