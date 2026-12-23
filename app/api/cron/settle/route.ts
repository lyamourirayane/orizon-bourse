import { getMarket, recordCloses } from "@/lib/server/quotes";
import { ApiError, getAdmin, handle } from "@/lib/server/supabase";
import { settleAll } from "@/lib/server/wallets";

export const maxDuration = 60;

/** Passage planifié (vercel.json) : clôtures du jour, ordres en attente, point quotidien de chaque portefeuille. */
export const GET = handle(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) throw new ApiError(401, "forbidden");
  const admin = getAdmin();
  if (!admin) throw new ApiError(503, "accounts-unavailable");
  const market = await getMarket();
  if (market.stale) throw new ApiError(502, "no-price");
  await recordCloses(market);
  return { settled: await settleAll(admin, market, true) };
});
