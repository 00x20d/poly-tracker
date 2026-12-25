"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDuration } from "@/lib/date";
import type { DailySummary } from "@/lib/types";
import { AXIS_TICK, CHART_TOOLTIP_STYLE } from "./chartTheme";
import { buildSleepDayPoints } from "./data";
import type { SleepDayPoint } from "./types";

function SleepPerDayTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: SleepDayPoint }>;
}) {
  const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!point) return null;

  return (
    <div style={CHART_TOOLTIP_STYLE} className="rounded-xl border px-3 py-2 shadow-sm">
      <p className="font-semibold">{point.label}</p>
      {point.coreMin !== null || point.napMin !== null ? (
        <>
          <p>Core: {formatDuration(point.coreMin ?? 0)}</p>
          <p>Nap: {formatDuration(point.napMin ?? 0)}</p>
        </>
      ) : point.hasLog ? (
        <p className="text-muted-foreground">
          No sleep logged{point.skipped > 0 ? ` · ${point.skipped} skipped` : ""}
        </p>
      ) : (
        <p className="text-muted-foreground">No log</p>
      )}
      {point.plannedMin !== null && <p>Planned time in bed: {formatDuration(point.plannedMin)}</p>}
    </div>
  );
}

export function SleepPerDayChart({ days }: { days: DailySummary[] }) {
  const data = buildSleepDayPoints(days);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 10, right: 4, bottom: 0, left: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          tick={AXIS_TICK}
        />
        <YAxis
          width={40}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          tickFormatter={(value: number) => `${value}h`}
        />
        <Tooltip content={<SleepPerDayTooltip />} cursor={{ fill: "var(--muted)" }} />
        <Bar dataKey="coreHours" name="Core" stackId="sleep" fill="var(--core)" />
        <Bar dataKey="napHours" name="Nap" stackId="sleep" fill="var(--nap)" radius={[3, 3, 0, 0]} />
        <Line
          type="stepAfter"
          dataKey="plannedHours"
          name="Planned time in bed"
          stroke="var(--muted-foreground)"
          strokeDasharray="4 4"
          strokeWidth={1}
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
        <Line
          type="linear"
          dataKey="missingMark"
          name="No log"
          stroke="none"
          dot={{ r: 3, fill: "var(--card)", stroke: "var(--muted-foreground)", strokeWidth: 1.5 }}
          activeDot={{ r: 4, fill: "var(--card)", stroke: "var(--muted-foreground)", strokeWidth: 1.5 }}
          isAnimationActive={false}
        />
        <Line
          type="linear"
          dataKey="skippedMark"
          name="Skipped only"
          stroke="none"
          dot={{ r: 3, fill: "var(--skipped)", stroke: "var(--skipped)", strokeWidth: 0 }}
          activeDot={{ r: 4, fill: "var(--skipped)", stroke: "var(--skipped)", strokeWidth: 0 }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
