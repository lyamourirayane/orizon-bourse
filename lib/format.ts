/**
 * Formatage des nombres et des dates, toujours en MAD.
 *   fr : « 12 500,00 MAD » · « 5,25 % »      en, ar : « 12,500.00 MAD » · « 5.25% »
 *
 * L'arrondi vient d'Intl, les séparateurs sont posés ici : ils varient d'un moteur à l'autre, ce qui casserait
 * l'hydratation. L'arabe garde les chiffres occidentaux, et chaque montant y est isolé (U+2066 … U+2069) pour que
 * le signe et l'unité restent du bon côté dans une phrase de droite à gauche.
 */
import { format as formatDateFns, isValid, parseISO } from "date-fns";
import { arMA, enUS, fr } from "date-fns/locale";
import { getLocale, type Locale } from "@/lib/i18n";

export const NNBSP = " ";
export const NBSP = " ";
export const MINUS = "−";
export const CURRENCY = "MAD";
/** Ce qu'on affiche quand il n'y a rien à mesurer. */
export const EMPTY = "—";

/** En arabe, garde l'ordre de lecture de gauche à droite d'un nombre, d'un montant ou d'un « 3 / 14 ». */
export const isolate = (s: string, locale: Locale = getLocale()): string => (locale === "ar" ? `\u2066${s}\u2069` : s);

const rawFormatters = new Map<string, Intl.NumberFormat>();

function rawFormatter(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`;
  let f = rawFormatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-US", {
      useGrouping: false,
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    });
    rawFormatters.set(key, f);
  }
  return f;
}

export interface NumberFormatOptions {
  /** Nombre de décimales (min = max). Défaut 2. */
  decimals?: number;
  /** Décimales minimales si différent de `decimals` (ex. 0 pour masquer ",00"). */
  minDecimals?: number;
  /** Afficher "+" devant les valeurs positives (variations). */
  signed?: boolean;
  /** Langue (défaut : langue courante de l'interface). */
  locale?: Locale;
}

const SEPARATORS: Record<Locale, { group: string; decimal: string }> = {
  en: { group: ",", decimal: "." },
  fr: { group: NNBSP, decimal: "," },
  ar: { group: ",", decimal: "." },
};

/** 1234567.5 → "1,234,567.50" (en) · "1 234 567,50" (fr) */
export function formatNumber(value: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  const decimals = options.decimals ?? 2;
  const minDecimals = options.minDecimals ?? decimals;
  const raw = rawFormatter(minDecimals, decimals).format(Math.abs(value)); // "1234567.50"
  const [intPart, fracPart] = raw.split(".");
  const sep = SEPARATORS[options.locale ?? getLocale()];
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep.group);
  const body = fracPart ? `${grouped}${sep.decimal}${fracPart}` : grouped;
  // Pas de "−0,00" : un montant arrondi à zéro n'a pas de signe.
  const isZero = /^[0.]+$/.test(raw);
  if (isZero) return body;
  if (value < 0) return `${MINUS}${body}`;
  return options.signed ? `+${body}` : body;
}

/** 12500 → "12 500,00 MAD" */
export function formatMAD(value: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  return isolate(`${formatNumber(value, options)}${NBSP}${CURRENCY}`, options.locale ?? getLocale());
}

/**
 * Format compact pour axes de graphes et petites cartes.
 * 950 → "950 MAD" · 12 500 → "12,5 k MAD" · 1 250 000 → "1,25 M MAD" · 2,1e9 → "2,1 Md MAD"
 */
export function formatCompactMAD(value: number, options: { currency?: boolean; locale?: Locale; minDecimals?: number } = {}): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const locale = options.locale ?? getLocale();
  const units: [number, string][] = [
    [1e9, locale === "fr" ? "Md" : "B"],
    [1e6, "M"],
    [1e3, "k"],
  ];
  const suffix = options.currency === false ? "" : `${NBSP}${CURRENCY}`;
  // fr : "12,5 k MAD" (espace avant l'unité) · en : "12.5k MAD"
  const gap = locale === "fr" ? NBSP : "";
  for (const [threshold, unit] of units) {
    if (abs >= threshold) {
      const n = formatNumber(value / threshold, { decimals: 2, minDecimals: options.minDecimals ?? 0, locale });
      return isolate(`${n}${gap}${unit}${suffix}`, locale);
    }
  }
  return isolate(`${formatNumber(value, { decimals: 0, locale })}${suffix}`, locale);
}

/**
 * Pourcentage à partir d'un RATIO décimal : 0.0525 → "5,25 %".
 * Toute la couche finance manipule des ratios (0.05), jamais des "5".
 */
export function formatPercent(ratio: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(ratio)) return "—";
  const locale = options.locale ?? getLocale();
  return isolate(`${formatNumber(ratio * 100, { decimals: 2, ...options, locale })}${locale === "fr" ? NBSP : ""}%`, locale);
}

/**
 * Parse une saisie utilisateur en nombre. Accepte "12 500,50", "12500.50", "12.500,50", "1 000".
 * Retourne null si la saisie n'est pas un nombre.
 */
export function parseAmount(input: string, locale: Locale = getLocale()): number | null {
  let s = input.trim().replace(/[\s  ]/g, "").replace(/MAD$/i, "").replace(MINUS, "-");
  if (s === "" || s === "-") return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    // Le dernier séparateur rencontré est le séparateur décimal.
    const decimalSep = lastComma > lastDot ? "," : ".";
    const groupSep = decimalSep === "," ? "." : ",";
    s = s.split(groupSep).join("").replace(decimalSep, ".");
  } else if (lastComma !== -1) {
    // en : "1,500" ou "1,250,000" = milliers ; sinon la virgule est décimale ("1,5").
    s = locale !== "fr" && /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.split(",").join("") : s.replace(",", ".");
  } else if (lastDot !== -1 && (s.match(/\./g)?.length ?? 0) > 1) {
    // "1.000.000" : points = milliers
    s = s.split(".").join("");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/**
 * Les dates métier sont des chaînes ISO "yyyy-MM-dd" sans heure ni fuseau.
 * `parseISO` de date-fns les interprète en heure LOCALE (pas UTC) : pas de décalage d'un jour.
 */
export type ISODate = string;

function toDate(input: Date | ISODate): Date {
  return typeof input === "string" ? parseISO(input) : input;
}

/** Date → "2026-12-14" (heure locale) */
export function toISODate(date: Date): ISODate {
  return formatDateFns(date, "yyyy-MM-dd");
}

export function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value)) && toISODate(parseISO(value)) === value;
}

const DATE_PATTERNS = {
  date: { fr: "d MMM yyyy", en: "MMM d, yyyy", ar: "d MMMM yyyy" },
  long: { fr: "EEEE d MMMM yyyy", en: "EEEE, MMMM d, yyyy", ar: "EEEE d MMMM yyyy" },
  weekday: { fr: "EEEE d MMMM", en: "EEEE, MMMM d", ar: "EEEE d MMMM" },
  dayMonth: { fr: "d MMM", en: "MMM d", ar: "d MMM" },
  time: { fr: "d MMM, HH:mm", en: "MMM d, HH:mm", ar: "d MMM، HH:mm" },
} as const;
const DATE_LOCALES = { fr, en: enUS, ar: arMA } as const;

function formatWith(input: Date | ISODate, kind: keyof typeof DATE_PATTERNS, locale: Locale = getLocale()): string {
  const d = toDate(input);
  if (!isValid(d)) return "—";
  return formatDateFns(d, DATE_PATTERNS[kind][locale], { locale: DATE_LOCALES[locale] });
}

export const formatDate = (d: Date | ISODate, locale?: Locale): string => formatWith(d, "date", locale);
export const formatDateLong = (d: Date | ISODate, locale?: Locale): string => formatWith(d, "long", locale);
export const formatWeekday = (d: Date | ISODate, locale?: Locale): string => formatWith(d, "weekday", locale);
export const formatDayMonth = (d: Date | ISODate, locale?: Locale): string => formatWith(d, "dayMonth", locale);
export const formatDateTime = (d: Date | ISODate, locale?: Locale): string => formatWith(d, "time", locale);

/** Multiple de valorisation : « 15,2x ». */
export const formatMultiple = (value: number): string => (Number.isFinite(value) ? isolate(`${formatNumber(value, { decimals: 1 })}x`, getLocale()) : EMPTY);

/** Variation donnée en pourcentage (et non en fraction) : 1,25 → « +1,25 % ». */
export const formatChange = (pct: number | null | undefined): string => (typeof pct === "number" ? formatPercent(pct / 100, { signed: true }) : EMPTY);
