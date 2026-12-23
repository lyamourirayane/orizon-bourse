/** Ce que montre la carte du marché : taille et couleur de chaque société. Fonctions pures. */
import type { Company } from "./companies";
import { marketCap } from "./metrics";
import { ytdOf, type Quote } from "./quotes";

export type SizeKey = "liquidity" | "session" | "cap";
export type PeriodKey = "day" | "week" | "month" | "ytd";

/** Variation à partir de laquelle la couleur est à son maximum, en pourcentage. */
export const COLOR_CAP: Record<PeriodKey, number> = { day: 3, week: 6, month: 12, ytd: 30 };

/** Montant échangé en moyenne par séance, en dirhams. À défaut de moyenne (introduction récente), celui de la séance. */
export function liquidity(quote: Quote | undefined): number | null {
  if (!quote) return null;
  return quote.avgVolume ? quote.avgVolume * quote.price : (quote.turnover ?? null);
}

export function sizeOf(key: SizeKey, company: Company, quote: Quote | undefined): number {
  const v = key === "cap" ? marketCap(company.metrics, quote?.price) : key === "session" ? quote?.turnover : liquidity(quote);
  return v && v > 0 ? v : 0;
}

/** Variation sur la période, en pourcentage. `null` si la société n'était pas encore cotée au début de la période. */
export function changeOf(key: PeriodKey, company: Company, quote: Quote | undefined, today: string): number | null {
  if (!quote) return null;
  if (key === "day") return quote.change;
  if (key === "ytd") return ytdOf(company.code, quote, Number(today.slice(0, 4)));
  const start = new Date(Date.parse(today) - (key === "week" ? 7 : 30) * 86_400_000).toISOString().slice(0, 10);
  if (company.listed && company.listed.date > start) return null;
  return (key === "week" ? quote.week : quote.month) ?? null;
}

/** Variation d'un groupe, pondérée par la capitalisation. */
export function groupChange(items: { company: Company; quote: Quote | undefined; change: number | null }[]): number | null {
  let total = 0;
  let weighted = 0;
  for (const { company, quote, change } of items) {
    const cap = marketCap(company.metrics, quote?.price);
    if (cap === null || change === null) continue;
    total += cap;
    weighted += cap * change;
  }
  return total > 0 ? weighted / total : null;
}

/** Intensité de la couleur, de -1 (forte baisse) à 1 (forte hausse). L'exposant détache du gris les petites variations. */
export const intensity = (change: number, cap: number): number => {
  const x = Math.min(1, Math.abs(change) / cap) ** 0.7;
  return change < 0 ? -x : x;
};

/** Taille du texte qui tient dans une case, ou `null` s'il n'y a pas la place. */
export function tileText(code: string, w: number, h: number): { code: number; change: number | null; name: boolean } | null {
  const wide = (w - 10) / (code.length * 0.76);
  if (w >= 52 && h >= 36) {
    const size = Math.min(wide, h * 0.32, 36);
    if (size >= 12) return { code: size, change: Math.max(11, Math.min(size * 0.5, 16)), name: w >= 140 && h >= 110 };
  }
  const size = Math.min((w - 6) / (code.length * 0.76), (h - 2) * 0.75, 14);
  return size >= 9 ? { code: size, change: null, name: false } : null;
}
