/**
 * Internationalisation sans dépendance, à la gettext : les textes sont écrits en français dans le code et passés à
 * `t()`. `./dict.ts` porte l'anglais et l'arabe ; `tests/i18n.test.ts` échoue si une clé utilisée n'y est pas.
 *
 * La langue courante est une variable de module posée par `LocaleProvider`, qui remonte l'arbre quand elle change.
 * Le rendu serveur est toujours en français.
 */
import { DICT } from "./dict";

export type Locale = "fr" | "en" | "ar";
export const LOCALES: Locale[] = ["fr", "en", "ar"];
export const DEFAULT_LOCALE: Locale = "fr";
export const isRtl = (l: Locale): boolean => l === "ar";

let current: Locale = DEFAULT_LOCALE;
export const getLocale = (): Locale => current;
export function setCurrentLocale(locale: Locale) {
  current = locale;
}

/** Virgule suivie d'une espace, dans l'écriture de la langue affichée. */
export const comma = (): string => (current === "ar" ? "، " : ", ");

export type Vars = Record<string, string | number>;

export function t(source: string, vars?: Vars): string {
  const entry = current === "fr" ? undefined : DICT[source];
  const message = entry ? entry[current === "en" ? 0 : 1] : source;
  return vars ? message.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : message;
}

/** Pluriel : tn(n, "{n} ligne", "{n} lignes"). Le français met zéro au singulier, l'anglais au pluriel. */
export function tn(n: number, one: string, other: string, vars?: Vars): string {
  const singular = current === "fr" ? Math.abs(n) < 2 : n === 1;
  return t(singular ? one : other, { n, ...vars });
}

export function pick<T>(values: Record<Locale, T>): T {
  return values[current];
}
