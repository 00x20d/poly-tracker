"use client";

import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AXIS_TICK, CHART_TOOLTIP_STYLE } from "./chartTheme";
import type { CaffeinePoint } from "./types";

export function CaffeineChart({ core, nap }: { core: CaffeinePoint[]; nap: CaffeinePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ScatterChart margin={{ top: 10, right: 8, bottom: 0, left: -22 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          type="number"
          dataKey="caffeineMg"
          name="Caffeine"
          unit="mg"
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <YAxis
          type="number"
          dataKey="onsetMin"
          name="Fell asleep"
          unit="m"
          width={44}
          tickLine={false}
          axisLine={false}
          tick={AXIS_TICK}
        />
        <Tooltip
          cursor={{ strokeDasharray: "3 3" }}
          formatter={(value, name) => [
            `${String(value)}${name === "Caffeine" ? "mg" : "m"}`,
            String(name),
          ]}
          contentStyle={CHART_TOOLTIP_STYLE}
        />
        <Scatter name="Core" data={core} fill="var(--core)" stroke="var(--card)" strokeWidth={1} />
        <Scatter name="Nap" data={nap} fill="var(--nap)" stroke="var(--card)" strokeWidth={1} />
      </ScatterChart>
    </ResponsiveContainer>
  );
}
