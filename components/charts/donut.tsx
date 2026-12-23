"use client";

import { formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Swatch } from "./kit";

export interface Slice {
  label: string;
  value: number;
  /** Montant déjà formaté, si la part seule ne suffit pas. */
  display?: string;
}
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-neutral)", "var(--chart-5)"];

/** Anneau et liste : la liste porte les valeurs, l'anneau la proportion. Au-delà de six parts, le reste est regroupé. */
export function Donut({ slices, restLabel, center, className }: { slices: Slice[]; restLabel: string; center?: { value: string; label: string }; className?: string }) {
  const positive = slices.filter((s) => s.value > 0);
  const shown = positive.length > 6 ? [...positive.slice(0, 5), { label: restLabel, value: positive.slice(5).reduce((a, s) => a + s.value, 0) } as Slice] : positive;
  const total = shown.reduce((a, s) => a + s.value, 0);
  if (total <= 0) return null;
  const offsets = shown.map((_, i) => shown.slice(0, i).reduce((a, s) => a + s.value, 0) / total);
  const gap = shown.length > 1 ? 0.004 : 0;
  return (
    <div className={cn("grid items-center gap-8 sm:grid-cols-[11rem_minmax(0,1fr)]", className)}>
      <div className="relative size-44">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
          {shown.map((s, i) => (
            <circle
              key={s.label}
              cx="50"
              cy="50"
              r="41"
              fill="none"
              stroke={COLORS[i]}
              strokeWidth="16"
              pathLength={1}
              strokeDasharray={`${Math.max(s.value / total - gap, 0.001)} 1`}
              strokeDashoffset={-offsets[i]}
            />
          ))}
        </svg>
        {center ? (
          <p className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
            <span className="text-base font-semibold">{center.value}</span>
            <span className="text-xs text-muted-foreground">{center.label}</span>
          </p>
        ) : null}
      </div>
      <ul className="min-w-0 divide-y">
        {shown.map((s, i) => (
          <li key={s.label} className="flex items-center gap-3 py-2 text-base">
            <Swatch color={COLORS[i]} />
            <span className="min-w-0 flex-1 truncate" title={s.label}>
              {s.label}
            </span>
            {s.display ? <span className="hidden shrink-0 text-muted-foreground sm:inline">{s.display}</span> : null}
            <span className="w-16 shrink-0 text-end font-medium">{formatPercent(s.value / total, { decimals: 1 })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
