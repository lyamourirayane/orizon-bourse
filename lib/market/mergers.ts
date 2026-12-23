/** Sociétés absorbées : ancien code, société qui la remplace, parité (`give` actions nouvelles pour `per` anciennes). */
export interface Merger {
  /** Nom de la société disparue, pour l'historique des opérations. */
  name: string;
  to: string;
  give: number;
  per: number;
  /** Cours d'admission du nouveau titre : prix auquel la fraction d'action restante est vendue. */
  price: number;
}

export const MERGERS: Record<string, Merger> = {
  // Fusion-absorption par Retail Holding, devenue LabelVie Groupe à sa première cotation, le 15 décembre 2026.
  LBV: { name: "Label'Vie", to: "LBG", give: 8, per: 11, price: 5019 },
};

export const currentCode = (code: string): string => MERGERS[code]?.to ?? code;
/** Remplace les anciens codes d'une liste de favoris, sans doublon. */
export const currentCodes = (codes: string[]): string[] => [...new Set(codes.map(currentCode))];
/** Même chose pour un mot-clé d'actualité (« c:LBV »). */
export const currentKeywords = (ids: string[]): string[] => [...new Set(ids.map((id) => (id.startsWith("c:") ? `c:${currentCode(id.slice(2))}` : id)))];
