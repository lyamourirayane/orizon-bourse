import { after } from "next/server";
import { sessionAt } from "@/lib/market/session";
import { getMarket, recordCloses } from "@/lib/server/quotes";
import { getAdmin } from "@/lib/server/supabase";
import { settleAll } from "@/lib/server/wallets";

let lastSettle = 0;

/** Cours de toute la cote. Pendant la séance, chaque relevé frais exécute aussi les ordres en attente des comptes. */
export async function GET() {
  const market = await getMarket();
  const admin = getAdmin();
  if (admin && !market.stale && sessionAt(new Date()).open && Date.now() - lastSettle > 60_000) {
    lastSettle = Date.now();
    after(async () => {
      try {
        await recordCloses(market);
        await settleAll(admin, market, false);
      } catch (e) {
        console.error("settle:", e);
      }
    });
  }
  return Response.json(market, { headers: { "cache-control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60" } });
}
