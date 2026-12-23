/**
 * La cote : une société par ligne dans `data/companies.json`.
 *
 * Tout ce qui décrit une valeur sans dépendre du cours vit dans ce fichier unique (nom, secteur, mode de
 * cotation, clôture de référence, fondamentaux, actionnaires). Le code de cotation est la seule clé de jointure
 * avec les cours en direct : `tests/companies.test.ts` vérifie qu'aucune valeur n'est incomplète sans raison connue.
 */
import raw from "@/data/companies.json";
import { MERGERS } from "./mergers";

export const SECTOR_LABELS = {
  agro: "Agroalimentaire",
  assurances: "Assurances",
  automobile: "Automobile",
  banques: "Banques",
  materiaux: "Matériaux de construction",
  distribution: "Distribution",
  energie: "Énergie",
  immobilier: "Immobilier",
  industrie: "Industrie et BTP",
  mines: "Mines",
  opci: "Foncières et OPCI",
  sante: "Santé",
  financiers: "Services financiers",
  technologies: "Technologies",
  autres: "Autres secteurs",
} as const;

export type Sector = keyof typeof SECTOR_LABELS;
export const SECTORS = Object.keys(SECTOR_LABELS) as Sector[];

export type QuotationMode = "continu" | "fixing";
export const MODE_LABELS: Record<QuotationMode, string> = { continu: "Continu", fixing: "Fixing" };

/** Fondamentaux indépendants du cours. `null` = non publié, jamais zéro. Les ratios sont des fractions (0,16 = 16 %). */
export interface Fundamentals {
  shares: number | null;
  eps26: number | null;
  eps27: number | null;
  dps26: number | null;
  dps27: number | null;
  bookValue: number | null;
  sales: number | null;
  fcf: number | null;
  roe: number | null;
  roa: number | null;
  payout: number | null;
  netMargin: number | null;
  ebitdaMargin: number | null;
}

export interface Shareholder {
  name: string;
  pct: number;
}

export interface Company {
  code: string;
  name: string;
  sector: Sector;
  mode: QuotationMode | null;
  /** Clôture du 31/12/2025 : sert au calcul de la performance annuelle, n'est jamais affichée comme un cours. */
  close2025: number | null;
  /** Introduction récente : date de première cotation et prix d'introduction. Aucun cours n'existe avant. */
  listed?: { date: string; price: number };
  about: { fr: string; en: string; ar: string };
  metrics: Fundamentals;
  shareholders: Shareholder[] | null;
}

export const COMPANIES = raw as Company[];

const BY_CODE = new Map(COMPANIES.map((c) => [c.code, c]));

export const companyOf = (code: string): Company | undefined => BY_CODE.get(code.toUpperCase());
export const companyName = (code: string): string => BY_CODE.get(code)?.name ?? MERGERS[code]?.name ?? code;

export const MASI = "MASI";
export const MASI20 = "MASI20";
export const INDEX_CLOSE_2025: Record<string, number> = { [MASI]: 18846, [MASI20]: 1485 };
export const INDEX_NAMES: Record<string, string> = { [MASI]: "MASI", [MASI20]: "MASI 20" };

/** Date du classeur dont viennent les fondamentaux (estimations 2026 et 2027 comprises). */
export const FUNDAMENTALS_DATE = "2026-08-24";

/** Symbole TradingView. Le MASI 20 y est coté MSI20. */
export const tvSymbol = (code: string): string => `CSEMA:${code === MASI20 ? "MSI20" : code}`;
export const tvUrl = (code: string): string => `https://www.tradingview.com/symbols/${tvSymbol(code).replace(":", "-")}/`;
/** Le solde du capital n'est pas un actionnaire : il ne compte pas dans le nombre de noms. */
export const isFloat = (name: string): boolean => /^(divers|autres)\b/i.test(name.trim());
