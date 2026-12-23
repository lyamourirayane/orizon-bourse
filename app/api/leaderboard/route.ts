import { z } from "zod";
import { getMarket } from "@/lib/server/quotes";
import { ApiError, handle, must, optionalUser, publicJson } from "@/lib/server/supabase";
import { rankWallets } from "@/lib/trading/leaderboard";
import { applyMergers } from "@/lib/trading/mergers";
import type { WalletState } from "@/lib/trading/engine";

const LIMIT = 100;

/** Classement général, ou d'une ligue (?league=). Les cent premiers, plus la ligne de l'appelant s'il est connecté. */
export const GET = handle(async (req) => {
  const { admin, userId } = await optionalUser(req);
  const league = new URL(req.url).searchParams.get("league");
  if (league && !z.uuid().safeParse(league).success) throw new ApiError(400, "bad-request");
  const market = await getMarket();
  const base = admin.from("portfolios").select("user_id, start_capital, state");
  const rows = must(await (league ? base.eq("league_id", league) : base.is("league_id", null)).limit(10_000)) as unknown as { user_id: string; start_capital: number; state: WalletState }[];
  const profiles = must(await admin.from("profiles").select("id, display_name").limit(20_000));
  const names = new Map(profiles.map((p) => [p.id as string, p.display_name as string]));
  const ranked = rankWallets(
    rows.map((r) => ({ userId: r.user_id, name: names.get(r.user_id) ?? "—", startCapital: Number(r.start_capital), state: applyMergers(r.state, new Date()) })),
    (code) => market.quotes[code]?.price ?? null,
    userId,
  );
  const body = { rows: ranked.filter((r, i) => i < LIMIT || r.self), total: ranked.length, asOf: market.asOf, stale: market.stale };
  return userId ? body : publicJson(body);
});
