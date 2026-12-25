"use client";

import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { bandsOverlappingHour } from "@/lib/alertness";
import type { AlertnessBand, AlertnessHour } from "@/lib/alertness";
import { pad2 } from "@/lib/date";
import { AXIS_TICK, CHART_TOOLTIP_STYLE } from "./chartTheme";

function AlertnessTooltip({
  active,
  payload,
  bands,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: AlertnessHour }>;
  bands: AlertnessBand[];
}) {
  const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!point || point.avg === null) return null;
  const activeBands = bandsOverlappingHour(bands, point.hour);

  return (
    <div style={CHART_TOOLTIP_STYLE} className="rounded-xl border px-3 py-2 shadow-sm">
      <p className="font-semibold">
        {pad2(point.hour)}:00–{pad2(point.hour + 1)}:00
      </p>
      <p>Avg alertness: {point.avg.toFixed(1)} / 5</p>
      <p className="text-muted-foreground">
        {point.count} {point.count === 1 ? "check-in" : "check-ins"} in this hour
      </p>
      {activeBands.length > 0 && (
        <p className="mt-1 text-muted-foreground">
          {activeBands.map((band) => `${band.label} ${band.timeLabel}`).join(" · ")}
        </p>
      )}
    </div>
  );
}

export function AlertnessChart({
  hours,
  bands,
}: {
  hours: AlertnessHour[];
  bands: AlertnessBand[];
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={hours} margin={{ top: 10, right: 10, bottom: 4, left: 0 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="x"
          name="Hour"
          domain={[0, 24]}
          ticks={[0, 6, 12, 18, 24]}
          tickFormatter={(value: number) => (value === 24 ? "24:00" : `${pad2(value)}:00`)}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <YAxis
          type="number"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          width={34}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        {bands.map((band) => (
          <ReferenceArea
            key={band.key}
            x1={band.startHour}
            x2={band.endHour}
            y1={1}
            y2={5}
            fill={band.kind === "core" ? "var(--core)" : "var(--nap)"}
            fillOpacity={band.kind === "core" ? 0.14 : 0.3}
            stroke={band.kind === "nap" ? "var(--nap)" : "none"}
            strokeOpacity={0.55}
            strokeWidth={1}
            ifOverflow="hidden"
          />
        ))}
        <Tooltip
          cursor={{ strokeDasharray: "3 3", stroke: "var(--border)" }}
          content={<AlertnessTooltip bands={bands} />}
        />
        <Line
          type="monotone"
          dataKey="avg"
          name="Hourly average"
          stroke="var(--foreground)"
          strokeWidth={2}
          dot={{ r: 3, fill: "var(--foreground)", stroke: "var(--card)", strokeWidth: 1 }}
          activeDot={{ r: 5 }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
