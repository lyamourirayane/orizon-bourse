"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, ChartTooltip, GRID, Legend } from "./kit";

export interface Series {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
}

/** Courbes sur un axe de catégories (dates ou années). `x` est placé proportionnellement au temps si c'est un nombre. */
export function LinesChart<P extends { x: number }>({
  data,
  series,
  formatX,
  formatY,
  formatValue = formatY,
  summary,
  height = "h-72",
  step,
  dots,
  xTicks,
  yTicks,
}: {
  data: P[];
  series: Series[];
  formatX: (x: number) => string;
  formatY: (v: number) => string;
  formatValue?: (v: number) => string;
  /** Lecture du graphe en une phrase, pour les lecteurs d'écran. */
  summary: string;
  height?: string;
  step?: boolean;
  dots?: boolean;
  /** Graduations imposées, quand les valeurs automatiques ne tombent pas rond. */
  xTicks?: number[];
  yTicks?: number[];
}) {
  return (
    <figure className="min-w-0">
      {series.length > 1 ? <Legend items={series.map((s) => ({ ...s, line: true }))} className="mb-4" /> : null}
      <div dir="ltr" className={`${height} overflow-x-clip`} role="img" aria-label={summary}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 288 }}>
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="x" type="number" scale="linear" domain={["dataMin", "dataMax"]} ticks={xTicks} tickFormatter={formatX} minTickGap={40} tickMargin={8} {...AXIS} />
            <YAxis domain={yTicks ? [yTicks[0], yTicks[yTicks.length - 1]] : ["auto", "auto"]} ticks={yTicks} tickFormatter={formatY} width={64} {...AXIS} />
            <Tooltip
              cursor={{ stroke: "var(--input)" }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as (P & Record<string, unknown>) | undefined) : undefined;
                if (!p) return null;
                return (
                  <ChartTooltip
                    title={formatX(p.x)}
                    rows={series.flatMap((s) => (typeof p[s.key] === "number" ? [{ label: s.label, value: formatValue(p[s.key] as number), color: s.color, line: true, dashed: s.dashed }] : []))}
                  />
                );
              }}
            />
            {series.map((s) => (
              <Line
                key={s.key}
                dataKey={s.key}
                type={step ? "stepAfter" : "linear"}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? "5 4" : undefined}
                dot={dots ? { r: 3, fill: s.color, strokeWidth: 0 } : false}
                isAnimationActive={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
