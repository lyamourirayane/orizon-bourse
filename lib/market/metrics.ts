/**
 * Indicateurs de valorisation, calculés au cours du moment.
 * Règle stricte : un indicateur incalculable n'est pas renvoyé. Pas de zéro, pas de « N/A » : un zéro se lirait
 * comme une mesure. Un cours nul est une absence de cours.
 */
import type { Fundamentals } from "./companies";

export type MetricKind = "money" | "compact" | "multiple" | "ratio";
export interface Metric {
  label: string;
  value: number;
  kind: MetricKind;
}
export interface MetricGroup {
  title: string;
  note: string;
  metrics: Metric[];
}

const ok = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const usable = (p: number | null | undefined): number | null => (ok(p) && p > 0 ? p : null);
const div = (a: number | null, b: number | null): number | null => (ok(a) && ok(b) && b !== 0 ? a / b : null);
const mul = (a: number | null, b: number | null): number | null => (ok(a) && ok(b) ? a * b : null);

export const marketCap = (m: Fundamentals, price: number | null | undefined) => mul(m.shares, usable(price));
export const per26 = (m: Fundamentals, price: number | null | undefined) => div(usable(price), m.eps26);
/** Rendement du dividende 2026, en fraction. */
export const yield26 = (m: Fundamentals, price: number | null | undefined) => div(m.dps26, usable(price));

const keep = (rows: [string, number | null, MetricKind][]): Metric[] =>
  rows.flatMap(([label, value, kind]) => (ok(value) ? [{ label, value, kind }] : []));

export function metricGroups(m: Fundamentals, rawPrice: number | null | undefined): MetricGroup[] {
  const price = usable(rawPrice);
  return [
    {
      title: "Valorisation",
      note: "Recalculée au cours affiché.",
      metrics: keep([
        ["Capitalisation", marketCap(m, price), "compact"],
        ["PER 2026", div(price, m.eps26), "multiple"],
        ["PER 2027 estimé", div(price, m.eps27), "multiple"],
        ["Cours / actif net", div(price, m.bookValue), "multiple"],
        ["Cours / chiffre d'affaires", div(price, m.sales), "multiple"],
        ["Cours / flux de trésorerie", div(price, m.fcf), "multiple"],
        ["Rendement du dividende 2026", div(m.dps26, price), "ratio"],
        ["Rendement du dividende 2027 estimé", div(m.dps27, price), "ratio"],
      ]),
    },
    {
      title: "Par action",
      note: "Ne dépend pas du cours.",
      metrics: keep([
        ["Bénéfice par action 2026", m.eps26, "money"],
        ["Bénéfice par action 2027 estimé", m.eps27, "money"],
        ["Dividende par action 2026", m.dps26, "money"],
        ["Dividende par action 2027 estimé", m.dps27, "money"],
        ["Actif net par action 2025", m.bookValue, "money"],
        ["Chiffre d'affaires par action 2025", m.sales, "money"],
        ["Flux de trésorerie par action 2025", m.fcf, "money"],
      ]),
    },
    {
      title: "Rentabilité",
      note: "Exercice 2025, clos.",
      metrics: keep([
        ["Rentabilité des fonds propres", m.roe, "ratio"],
        ["Rentabilité des actifs", m.roa, "ratio"],
        ["Taux de distribution", m.payout, "ratio"],
        ["Marge nette", m.netMargin, "ratio"],
        ["Marge d'EBITDA", m.ebitdaMargin, "ratio"],
      ]),
    },
  ].filter((g) => g.metrics.length > 0) as MetricGroup[];
}
