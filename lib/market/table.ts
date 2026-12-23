/** Filtre et tri de la cote : fonctions pures, partagées par la page et les tests. */
import type { Company, QuotationMode, Sector } from "./companies";
import { MERGERS } from "./mergers";
import { marketCap, per26, yield26 } from "./metrics";
import { ytdOf, type Quotes } from "./quotes";

export type SortKey = "name" | "price" | "change" | "ytd" | "cap" | "per" | "yield";
export interface Sort {
  key: SortKey;
  desc: boolean;
}
/** Sens utile au premier clic : le plus grand d'abord, sauf le nom et le PER (le moins cher d'abord). */
export const FIRST_DESC: Record<SortKey, boolean> = { name: false, price: true, change: true, ytd: true, cap: true, per: false, yield: true };

export interface StockRow {
  company: Company;
  price: number | null;
  change: number | null;
  ytd: number | null;
  cap: number | null;
  per: number | null;
  yield: number | null;
}
export function stockRow(company: Company, quotes: Quotes, year: number): StockRow {
  const q = quotes[company.code];
  const price = q?.price ?? null;
  const per = per26(company.metrics, price);
  return {
    company,
    price,
    change: q?.change ?? null,
    ytd: ytdOf(company.code, q, year),
    cap: marketCap(company.metrics, price),
    // Un PER négatif (perte) n'est pas un PER bas : il ne se compare pas.
    per: per !== null && per > 0 ? per : null,
    yield: yield26(company.metrics, price),
  };
}

export interface Filters {
  query: string;
  sector: Sector | "all";
  mode: QuotationMode | "all";
  favourites: string[] | null;
}
const fold = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Anciens noms et codes d'une société issue d'une fusion : on la retrouve sous les deux. */
const formerly = (code: string): string => Object.entries(MERGERS).flatMap(([from, m]) => (m.to === code ? [from, m.name] : [])).join(" ");

export function filterRows(rows: StockRow[], f: Filters): StockRow[] {
  const q = fold(f.query.trim());
  return rows.filter(
    ({ company: c }) =>
      (!q || fold(c.name).includes(q) || c.code.toLowerCase().includes(q) || fold(formerly(c.code)).includes(q)) &&
      (f.sector === "all" || c.sector === f.sector) &&
      (f.mode === "all" || c.mode === f.mode) &&
      (!f.favourites || f.favourites.includes(c.code)),
  );
}

/** Les valeurs sans mesure restent en fin de liste, quel que soit le sens. */
export function sortRows(rows: StockRow[], { key, desc }: Sort): StockRow[] {
  const byName = (a: StockRow, b: StockRow) => a.company.name.localeCompare(b.company.name, "fr");
  if (key === "name") return [...rows].sort((a, b) => (desc ? byName(b, a) : byName(a, b)));
  return [...rows].sort((a, b) => {
    const [x, y] = [a[key], b[key]];
    if (x === null || y === null) return x === y ? byName(a, b) : x === null ? 1 : -1;
    return (desc ? y - x : x - y) || byName(a, b);
  });
}

/** Plus fortes hausses et baisses du jour ; une valeur inchangée n'est ni l'une ni l'autre. */
export function movers(rows: StockRow[], n = 5): { up: StockRow[]; down: StockRow[] } {
  const sorted = sortRows(rows.filter((r) => r.change !== null), { key: "change", desc: true });
  return { up: sorted.filter((r) => r.change! > 0).slice(0, n), down: sorted.filter((r) => r.change! < 0).reverse().slice(0, n) };
}
