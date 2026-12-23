/** Indicateurs macroéconomiques du Maroc : Banque mondiale, et décisions de Bank Al-Maghrib pour le taux directeur. */
export interface MacroPoint {
  /** « 2024 » ou « 2024-06 ». */
  period: string;
  value: number;
}
export type MacroId = "inflation" | "growth" | "policy" | "unemployment" | "employment";
export type MacroSeries = Record<MacroId, MacroPoint[]>;

export const WORLD_BANK_CODES: Record<Exclude<MacroId, "policy">, string> = {
  inflation: "FP.CPI.TOTL.ZG",
  growth: "NY.GDP.MKTP.KD.ZG",
  unemployment: "SL.UEM.TOTL.ZS",
  employment: "SL.EMP.TOTL.SP.ZS",
};

/**
 * Taux directeur : une ligne par décision qui l'a modifié. La Banque mondiale ne publie pas cette série ; elle est
 * tenue à la main, et la page l'écrit avec la date de vérification. À compléter après chaque conseil de BAM.
 */
export const POLICY_RATE: MacroPoint[] = [
  { period: "2012-03", value: 3 },
  { period: "2014-09", value: 2.75 },
  { period: "2014-12", value: 2.5 },
  { period: "2016-03", value: 2.25 },
  { period: "2020-03", value: 2 },
  { period: "2020-06", value: 1.5 },
  { period: "2022-09", value: 2 },
  { period: "2022-12", value: 2.5 },
  { period: "2023-03", value: 3 },
  { period: "2024-06", value: 2.75 },
  { period: "2024-12", value: 2.5 },
  { period: "2025-03", value: 2.25 },
  { period: "2026-12", value: 2.25 },
];
/** Conseil de Bank Al-Maghrib du 15 décembre 2026 : taux maintenu à 2,25 %. */
export const POLICY_RATE_CHECKED = "2026-12-15";

/** Réponse `[métadonnées, lignes]`. Le tri se fait sur la valeur brute : `Number(null)` vaudrait 0, une fausse mesure. */
export function parseWorldBank(json: unknown): MacroPoint[] {
  const rows = Array.isArray(json) && Array.isArray(json[1]) ? (json[1] as { date?: unknown; value?: unknown }[]) : [];
  return rows
    .flatMap((r) => (typeof r.value === "number" && Number.isFinite(r.value) && /^\d{4}$/.test(String(r.date)) ? [{ period: String(r.date), value: r.value }] : []))
    .sort((a, b) => a.period.localeCompare(b.period));
}
