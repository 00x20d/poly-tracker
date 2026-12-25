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
import { AXIS_TICK, CHART_TOOLTIP_STYLE } from "./chartTheme";
import type { EnergyPoint } from "./types";

export function EnergyAfterChart({ core, nap }: { core: EnergyPoint[]; nap: EnergyPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 10, right: 10, bottom: 4, left: -22 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="hours"
          name="Sleep"
          unit="h"
          domain={[0, "dataMax"]}
          tickCount={4}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <YAxis
          type="number"
          dataKey="energy"
          name="Energy after"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          width={34}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <ZAxis range={[60, 60]} />
        <Tooltip cursor={{ strokeDasharray: "3 3", stroke: "var(--border)" }} contentStyle={CHART_TOOLTIP_STYLE} />
        <Scatter name="Core" data={core} fill="var(--core)" />
        <Scatter name="Nap" data={nap} fill="var(--nap)" />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
