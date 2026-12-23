/** Classement : valeur aux cours du moment, départage par ordre alphabétique pour rester stable. */
import { valuate, type WalletState } from "./engine";

export interface RankingEntry {
  userId: string;
  name: string;
  startCapital: number;
  state: WalletState;
}
export interface RankingRow {
  rank: number;
  name: string;
  cash: number;
  invested: number;
  value: number;
  /** Rendement depuis le capital de départ, en fraction. */
  performance: number;
  self: boolean;
}

/** Ne renvoie ni identifiant, ni e-mail, ni détail des lignes : seulement ce qu'un classement affiche. */
export function rankWallets(entries: RankingEntry[], priceOf: (code: string) => number | null, selfId: string | null): RankingRow[] {
  const rows = entries
    .map((e) => {
      const v = valuate(e.state, priceOf);
      return { name: e.name, cash: v.cash, invested: v.invested, value: v.value, performance: e.startCapital > 0 ? v.value / e.startCapital - 1 : 0, self: e.userId === selfId };
    })
    .sort((a, b) => b.performance - a.performance || a.name.localeCompare(b.name, "fr"));
  let rank = 0;
  return rows.map((r, i) => {
    // Ex æquo : même rang.
    if (i === 0 || r.performance !== rows[i - 1].performance) rank = i + 1;
    return { rank, ...r };
  });
}

export type LeagueStatus = "upcoming" | "running" | "ended";
export interface League {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  startCapital: number;
  entrants: number;
  joined: boolean;
}
export function leagueStatus(l: Pick<League, "startsAt" | "endsAt">, now: Date): LeagueStatus {
  const start = Date.parse(l.startsAt);
  const end = Date.parse(l.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || now.getTime() < start) return "upcoming";
  return now.getTime() < end ? "running" : "ended";
}
