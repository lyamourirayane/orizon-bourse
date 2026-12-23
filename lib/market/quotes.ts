/** Lecture des réponses du screener TradingView : fonctions pures, testées sans réseau. */
import { COMPANIES, INDEX_CLOSE_2025, MASI, MASI20, companyOf } from "./companies";

export interface Quote {
  price: number;
  /** Variation du jour en pourcentage. `null` si la source ne la donne pas. */
  change: number | null;
  /** Performance depuis le 1er janvier publiée par la source, en pourcentage. */
  ytd: number | null;
  /** Performances sur une semaine et un mois, en pourcentage. */
  week?: number | null;
  month?: number | null;
  /** Montant échangé pendant la dernière séance, en dirhams. */
  turnover?: number | null;
  /** Nombre moyen de titres échangés par séance, sur 30 séances (10 pour une introduction récente). */
  avgVolume?: number | null;
}
export type Quotes = Record<string, Quote>;

export interface HistoryPoint {
  date: string;
  close: number;
}
export type History = Record<string, HistoryPoint[]>;

/** Ordre des colonnes demandées au screener (voir lib/server/quotes.ts). */
export const SCAN_COLUMNS = ["name", "description", "close", "change", "Perf.YTD", "Perf.Y", "Perf.6M", "Perf.3M", "Perf.1M", "Perf.W", "Value.Traded", "average_volume_30d_calc", "average_volume_10d_calc"] as const;
export type ScanRow = { d: (string | number | null)[] };

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Le MASI 20 circule sous plusieurs graphies (MSI20, MASI20, MASI_20) : toutes reviennent au code interne. */
export function normalizeCode(ticker: string): string {
  const t = ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (t === "MSI20" || (t.startsWith("MASI") && t.includes("20"))) return MASI20;
  return t;
}

const known = (code: string): boolean => code === MASI || code === MASI20 || companyOf(code) !== undefined;

export function parseQuotes(rows: ScanRow[]): Quotes {
  const out: Quotes = {};
  for (const row of rows) {
    const code = normalizeCode(String(row.d[0] ?? ""));
    const price = num(row.d[2]);
    if (!known(code) || price === null || price <= 0 || out[code]) continue;
    out[code] = { price, change: num(row.d[3]), ytd: num(row.d[4]), week: num(row.d[9]), month: num(row.d[8]), turnover: num(row.d[10]), avgVolume: num(row.d[11]) ?? num(row.d[12]) };
  }
  return out;
}

const DAY = 86_400_000;

/**
 * Cours passés déduits des performances publiées par la source : cours(t) = clôture / (1 + perf / 100).
 * Sept points sur un an, tous issus de cours observés : aucun point intermédiaire n'est inventé.
 */
export function parseHistory(rows: ScanRow[], now: Date): History {
  const iso = (days: number) => new Date(now.getTime() - days * DAY).toISOString().slice(0, 10);
  const windows: [number, string][] = [
    [5, iso(365)],
    [6, iso(182)],
    [7, iso(91)],
    [4, `${now.getUTCFullYear()}-01-01`],
    [8, iso(30)],
    [9, iso(7)],
  ];
  const out: History = {};
  for (const row of rows) {
    const code = normalizeCode(String(row.d[0] ?? ""));
    const close = num(row.d[2]);
    if (!known(code) || close === null || close <= 0) continue;
    const points = new Map<string, number>();
    for (const [i, date] of windows) {
      const perf = num(row.d[i]);
      if (perf === null || perf <= -100) continue;
      points.set(date, Math.round((close / (1 + perf / 100)) * 100) / 100);
    }
    points.set(iso(0), close);
    // La source prolonge ses performances avant l'introduction : on repart du prix d'introduction, connu.
    const listed = companyOf(code)?.listed;
    if (listed) {
      for (const date of [...points.keys()]) if (date <= listed.date) points.delete(date);
      if (listed.date > iso(365) && listed.date < iso(0)) points.set(listed.date, listed.price);
    }
    if (points.size >= 2) out[code] = [...points].map(([date, c]) => ({ date, close: c })).sort((a, b) => a.date.localeCompare(b.date));
  }
  return out;
}

const listedIn = (code: string, year: number): boolean => companyOf(code)?.listed?.date.startsWith(String(year)) ?? false;

/** Performance depuis le prix d'introduction, en pourcentage, l'année de l'introduction seulement. */
export function sinceListing(code: string, quote: Quote | undefined, year: number): number | null {
  const listed = companyOf(code)?.listed;
  return listed && listedIn(code, year) && quote && quote.price > 0 ? (quote.price / listed.price - 1) * 100 : null;
}

/**
 * Performance depuis le 1er janvier, en pourcentage.
 *
 * En 2026, elle se mesure depuis la clôture du 31/12/2025 du classeur. Dès 2027 cette référence est périmée : on
 * passe à la performance publiée par la source, plutôt que d'afficher deux années sous le nom d'une seule.
 * Une société introduite dans l'année n'a pas de performance depuis janvier.
 */
export function ytdOf(code: string, quote: Quote | undefined, year: number): number | null {
  if (!quote || quote.price <= 0) return null;
  if (listedIn(code, year)) return null;
  const ref = INDEX_CLOSE_2025[code] ?? companyOf(code)?.close2025 ?? null;
  if (year === 2026 && ref && ref > 0) return ((quote.price - ref) / ref) * 100;
  return quote.ytd;
}

export const ALL_SYMBOLS = [...COMPANIES.map((c) => `CSEMA:${c.code}`), "CSEMA:MASI", "CSEMA:MSI20", "CSEMA:MASI20"];
