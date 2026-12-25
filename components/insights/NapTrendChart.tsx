"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { NapTrendPoint } from "@/lib/naps";
import { AXIS_TICK, CHART_TOOLTIP_STYLE } from "./chartTheme";

function NapTrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: NapTrendPoint }>;
}) {
  const point = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!point || (point.onsetMin === null && point.wakeEnergy === null)) return null;

  return (
    <div style={CHART_TOOLTIP_STYLE} className="rounded-xl border px-3 py-2 shadow-sm">
      <p className="font-semibold">{point.label}</p>
      {point.onsetMin !== null && <p>Fell asleep: {Math.round(point.onsetMin)} min</p>}
      {point.wakeEnergy !== null && <p>Wake energy: {point.wakeEnergy.toFixed(1)} / 5</p>}
      <p className="text-muted-foreground">
        {point.naps} {point.naps === 1 ? "nap" : "naps"}
      </p>
    </div>
  );
}

export function NapTrendChart({ points }: { points: NapTrendPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: -10 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          minTickGap={18}
          tick={AXIS_TICK}
        />
        <YAxis
          yAxisId="onset"
          width={36}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
          tickFormatter={(value: number) => `${value}m`}
        />
        <YAxis
          yAxisId="energy"
          orientation="right"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          width={22}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip content={<NapTrendTooltip />} cursor={{ stroke: "var(--border)" }} />
        <Line
          yAxisId="onset"
          type="monotone"
          dataKey="onsetMin"
          name="Fell asleep"
          stroke="var(--nap)"
          strokeWidth={2}
          dot={{ r: 2, fill: "var(--nap)" }}
          activeDot={{ r: 4 }}
          connectNulls={false}
          isAnimationActive={false}
        />
        <Line
          yAxisId="energy"
          type="monotone"
          dataKey="wakeEnergy"
          name="Wake energy"
          stroke="var(--primary)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
          dot={{ r: 2, fill: "var(--primary)" }}
          activeDot={{ r: 4 }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
