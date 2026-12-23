import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MASI } from "@/lib/market/companies";
import { sessionAt } from "@/lib/market/session";
import { START_CAPITAL, emptyWallet, settle, withSnapshot, type Context, type WalletState } from "@/lib/trading/engine";
import { applyMergers } from "@/lib/trading/mergers";
import type { Market } from "./quotes";
import { ApiError, must } from "./supabase";

interface LeagueWindow {
  name: string;
  starts_at: string;
  ends_at: string;
}
export interface WalletRow {
  id: string;
  user_id: string;
  league_id: string | null;
  start_capital: number;
  state: WalletState;
  version: number;
  leagues: LeagueWindow | null;
}
const COLUMNS = "id, user_id, league_id, start_capital, state, version, leagues(name, starts_at, ends_at)";

/** Contexte d'exécution : l'heure et les cours viennent du serveur, jamais de la requête. */
export function contextFor(row: Pick<WalletRow, "leagues">, market: Market): Context {
  const now = new Date();
  const session = sessionAt(now);
  return {
    now,
    today: session.date,
    // Cours périmé : l'ordre est mis en attente plutôt qu'exécuté à un prix d'hier.
    sessionOpen: session.open && !market.stale,
    priceOf: (code) => market.quotes[code]?.price ?? null,
    window: row.leagues ? { startsAt: row.leagues.starts_at, endsAt: row.leagues.ends_at } : null,
  };
}

/** Exécute les ordres atteints, puis met à jour le point du jour. */
export function refresh(row: WalletRow, market: Market): WalletState {
  const ctx = contextFor(row, market);
  const settled = settle(row.state, ctx);
  // Une ligue terminée garde son dernier point : son résultat ne bouge plus avec le marché.
  const ended = ctx.window && Date.parse(ctx.window.endsAt) <= ctx.now.getTime();
  return market.stale || ended ? settled : withSnapshot(settled, ctx, market.quotes[MASI]?.price ?? null);
}

export async function walletsOf(admin: SupabaseClient, userId: string): Promise<WalletRow[]> {
  const read = async () => must(await admin.from("portfolios").select(COLUMNS).eq("user_id", userId).order("created_at")) as unknown as WalletRow[];
  const rows = await read();
  if (rows.some((r) => r.league_id === null)) return rows;
  // Premier passage : le portefeuille principal. L'index unique tranche si deux requêtes arrivent ensemble.
  await admin.from("portfolios").insert({ user_id: userId, start_capital: START_CAPITAL, state: emptyWallet() });
  return read();
}

/**
 * Lit, transforme, réécrit si la version n'a pas bougé entre-temps ; sinon recommence sur l'état à jour.
 * `change` peut renvoyer le même état : rien n'est alors écrit.
 */
export async function updateWallet<T>(admin: SupabaseClient, id: string, userId: string | null, change: (row: WalletRow) => { state: WalletState; result: T }): Promise<{ row: WalletRow; result: T }> {
  for (let attempt = 0; attempt < 5; attempt++) {
    let query = admin.from("portfolios").select(COLUMNS).eq("id", id);
    if (userId) query = query.eq("user_id", userId);
    const row = (await query.maybeSingle()).data as unknown as WalletRow | null;
    if (!row) throw new ApiError(404, "no-wallet");
    row.start_capital = Number(row.start_capital);
    // Une fusion est enregistrée au premier passage, avant tout autre changement.
    const { state, result } = change({ ...row, state: applyMergers(row.state, new Date()) });
    if (state === row.state) return { row, result };
    const saved = must(
      await admin
        .from("portfolios")
        .update({ state, version: row.version + 1, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("version", row.version)
        .select("id"),
    );
    if (saved.length === 1) return { row: { ...row, state, version: row.version + 1 }, result };
  }
  throw new ApiError(409, "busy");
}

/** Traite les portefeuilles qui ont un ordre en attente (ou tous, pour le point quotidien), par lots. */
export async function settleAll(admin: SupabaseClient, market: Market, everyone: boolean): Promise<number> {
  let done = 0;
  let after = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    let query = admin.from("portfolios").select("id").gt("id", after).order("id").limit(200);
    if (!everyone) query = query.gt("pending", 0);
    const batch = must(await query);
    if (batch.length === 0) return done;
    for (let i = 0; i < batch.length; i += 10) {
      const results = await Promise.allSettled(batch.slice(i, i + 10).map((p) => updateWallet(admin, p.id, null, (row) => ({ state: refresh(row, market), result: null }))));
      done += results.filter((r) => r.status === "fulfilled").length;
    }
    after = batch[batch.length - 1].id;
  }
}

export const toClient = (row: WalletRow) => ({
  id: row.id,
  leagueId: row.league_id,
  leagueName: row.leagues?.name ?? null,
  window: row.leagues ? { startsAt: row.leagues.starts_at, endsAt: row.leagues.ends_at } : null,
  startCapital: Number(row.start_capital),
  state: row.state,
});
