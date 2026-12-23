import { z } from "zod";
import { companyOf } from "@/lib/market/companies";
import { getMarket } from "@/lib/server/quotes";
import { ApiError, handle, requireUser } from "@/lib/server/supabase";
import { contextFor, refresh, toClient, updateWallet, walletsOf } from "@/lib/server/wallets";
import { emptyWallet, placeOrder } from "@/lib/trading/engine";

/** Mes portefeuilles (principal et ligues), ordres atteints exécutés au passage. */
export const GET = handle(async (req) => {
  const { admin, user } = await requireUser(req);
  const market = await getMarket();
  const rows = await walletsOf(admin, user.id);
  const wallets = await Promise.all(rows.map((r) => updateWallet(admin, r.id, user.id, (row) => ({ state: refresh(row, market), result: null }))));
  return { wallets: wallets.map((w) => toClient(w.row)) };
});

const Action = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("order"),
    walletId: z.uuid(),
    order: z.object({
      id: z.string().min(1).max(64),
      side: z.enum(["buy", "sell"]),
      type: z.enum(["market", "limit"]),
      code: z.string().max(8),
      qty: z.number(),
      limit: z.number().nullish(),
    }),
  }),
  z.object({ action: z.literal("cancel"), walletId: z.uuid(), orderId: z.string().max(64) }),
  z.object({ action: z.literal("dismiss"), walletId: z.uuid() }),
  z.object({ action: z.literal("reset"), walletId: z.uuid() }),
]);

export const POST = handle(async (req) => {
  const { admin, user } = await requireUser(req);
  const parsed = Action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "bad-request");
  const body = parsed.data;
  const market = body.action === "order" ? await getMarket() : null;

  const { row, result } = await updateWallet(admin, body.walletId, user.id, (current) => {
    const { state } = current;
    switch (body.action) {
      case "order": {
        // Une requête rejouée (double clic, reprise réseau) ne passe pas l'ordre deux fois.
        if (state.orders.some((o) => o.id === body.order.id) || state.trades.some((x) => x.id === body.order.id)) return { state, result: null };
        const res = placeOrder(state, body.order, contextFor(current, market!), (code) => companyOf(code)?.code === code);
        if (!res.ok) throw new ApiError(422, res.error);
        return { state: res.state, result: { outcome: res.outcome, trade: res.trade } };
      }
      case "cancel":
        return { state: { ...state, orders: state.orders.filter((o) => o.id !== body.orderId) }, result: null };
      case "dismiss":
        return { state: { ...state, rejected: [] }, result: null };
      case "reset":
        // Un concurrent qui pourrait effacer ses pertes fausserait le classement de la ligue.
        if (current.league_id) throw new ApiError(403, "no-reset");
        return { state: emptyWallet(current.start_capital), result: null };
    }
  });
  return { wallet: toClient(row), result };
});
