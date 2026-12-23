/** Applique les fusions à un portefeuille. Sans effet, et sans copie, sur un état déjà à jour. */
import { MERGERS } from "@/lib/market/mergers";
import { saleBreakdown, type WalletState } from "./engine";

export function applyMergers(state: WalletState, now: Date): WalletState {
  const at = now.toISOString();
  let next = state;
  for (const [from, { to, give, per, price }] of Object.entries(MERGERS)) {
    const cancelled = next.orders.filter((o) => o.code === from);
    if (cancelled.length > 0) {
      next = {
        ...next,
        orders: next.orders.filter((o) => o.code !== from),
        rejected: [...next.rejected, ...cancelled.map((order) => ({ order, reason: "merged" as const, at }))].slice(-20),
      };
    }
    const old = next.holdings[from];
    if (!old) continue;
    const holdings = { ...next.holdings };
    delete holdings[from];
    const whole = Math.floor((old.qty * give) / per);
    const fraction = ((old.qty * give) % per) / per;
    // Le coût total ne change pas : il se répartit sur les nouvelles actions.
    const avg = (old.avg * per) / give;
    if (whole > 0) {
      const held = holdings[to] ?? { qty: 0, avg: 0 };
      const qty = held.qty + whole;
      holdings[to] = { qty, avg: (held.qty * held.avg + whole * avg) / qty };
    }
    next = { ...next, holdings };
    if (fraction > 0) {
      const sale = saleBreakdown(fraction, price, avg);
      next = {
        ...next,
        cash: Math.round((next.cash + sale.net) * 100) / 100,
        trades: [...next.trades, { id: `fusion-${from}`, side: "sell" as const, code: to, qty: fraction, price, tax: sale.tax, gain: sale.gain, at }].slice(-500),
      };
    }
  }
  return next;
}
