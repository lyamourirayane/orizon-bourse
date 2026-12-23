/** Hypothèses des simulateurs, réunies ici pour être relues d'un coup d'œil. */
export const RISK_PROFILES = [
  { id: "prudent", label: "Prudent", rate: 3.5 },
  { id: "balanced", label: "Équilibré", rate: 6.5 },
  { id: "dynamic", label: "Dynamique", rate: 9.5 },
] as const;
export const DEFAULT_INFLATION = 1.8;
/** TVA sur les intérêts des crédits bancaires au Maroc. */
export const LOAN_VAT = 0.1;
