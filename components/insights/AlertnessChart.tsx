"use client";

import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { pad2 } from "@/lib/date";
import { AXIS_TICK, CHART_TOOLTIP_STYLE } from "./chartTheme";
import type { AlertnessPoint } from "./types";

export function AlertnessChart({ points }: { points: AlertnessPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 10, right: 10, bottom: 4, left: -22 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="hour"
          name="Time"
          domain={[0, 24]}
          ticks={[0, 6, 12, 18, 24]}
          tickFormatter={(value: number) => `${pad2(value % 24)}:00`}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <YAxis
          type="number"
          dataKey="alertness"
          name="Alertness"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          width={34}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <ZAxis range={[60, 60]} />
        <Tooltip cursor={{ strokeDasharray: "3 3", stroke: "var(--border)" }} contentStyle={CHART_TOOLTIP_STYLE} />
        <Scatter name="Alertness" data={points} fill="var(--core)" />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
