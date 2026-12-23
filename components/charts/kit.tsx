"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export const AXIS = { axisLine: false, tickLine: false, tick: { fill: "var(--chart-text)", fontSize: 13 } } as const;
export const GRID = { stroke: "var(--chart-grid)", vertical: false } as const;

/** Repère de légende : le même trait que la courbe (plein ou pointillé), ou un carré pour une surface. */
export function Swatch({ color, line, dashed }: { color: string; line?: boolean; dashed?: boolean }) {
  return line ? (
    <span aria-hidden="true" className="inline-block w-4 shrink-0" style={{ borderTop: `2px ${dashed ? "dashed" : "solid"} ${color}` }} />
  ) : (
    <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} />
  );
}

export interface Row {
  label: string;
  value: string;
  color?: string;
  line?: boolean;
  dashed?: boolean;
}

export function ChartTooltip({ title, rows, footer }: { title: string; rows: Row[]; footer?: string }) {
  return (
    <div className="min-w-44 rounded-xl border bg-popover px-4 py-3 text-sm text-popover-foreground shadow-float">
      <p className="mb-2 font-medium">{title}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-muted-foreground">
              {r.color ? <Swatch color={r.color} line={r.line} dashed={r.dashed} /> : null}
              {r.label}
            </span>
            <span className="font-medium">{r.value}</span>
          </li>
        ))}
      </ul>
      {footer ? <p className="mt-2 border-t pt-2 text-muted-foreground">{footer}</p> : null}
    </div>
  );
}

export function Legend({ items, className }: { items: { label: string; color: string; line?: boolean; dashed?: boolean }[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-6 gap-y-1 text-sm", className)}>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-2">
          <Swatch {...i} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
