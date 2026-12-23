/**
 * Moteur du portefeuille virtuel : UN seul jeu de règles, exécuté dans le navigateur sans compte et sur le serveur
 * avec un compte. Fonctions pures : un état et un contexte (heure, séance, cours) entrent, un nouvel état sort.
 *
 * Règles :
 *   - pendant la séance, un ordre au marché s'exécute au cours affiché ; hors séance il attend l'ouverture ;
 *   - un ordre à cours limité s'exécute dès que le cours l'atteint, au cours du moment (jamais moins bien que la limite) ;
 *   - ce qui est engagé par un ordre en attente n'est plus disponible pour un autre ;
 *   - une plus-value est taxée à 15 % à la vente, sur le gain seul ; une moins-value ne donne aucun crédit d'impôt ;
 *   - le coût moyen pondéré est mis à jour à l'achat, inchangé à la vente.
 */
export const START_CAPITAL = 100_000;
export const CAPITAL_GAINS_RATE = 0.15;
export const MAX_QUANTITY = 1_000_000;
const MAX_PENDING = 50;
const MAX_TRADES = 500;

export type Side = "buy" | "sell";
export type OrderType = "market" | "limit";

export interface Order {
  id: string;
  side: Side;
  type: OrderType;
  code: string;
  qty: number;
  limit: number | null;
  createdAt: string;
}
export interface Trade {
  id: string;
  side: Side;
  code: string;
  qty: number;
  price: number;
  /** Impôt retenu (ventes bénéficiaires). */
  tax: number;
  /** Plus ou moins-value réalisée avant impôt (ventes). */
  gain: number;
  at: string;
}
export interface RejectedOrder {
  order: Order;
  reason: TradeError;
  at: string;
}
export interface Snapshot {
  date: string;
  value: number;
  masi: number | null;
}
export interface Holding {
  qty: number;
  avg: number;
}
export interface WalletState {
  cash: number;
  holdings: Record<string, Holding>;
  orders: Order[];
  rejected: RejectedOrder[];
  trades: Trade[];
  snapshots: Snapshot[];
}

export type TradeError =
  | "unknown-stock"
  | "merged"
  | "bad-quantity"
  | "bad-limit"
  | "no-price"
  | "no-cash"
  | "no-shares"
  | "too-many-orders"
  | "league-not-started"
  | "league-ended";

export interface Context {
  now: Date;
  /** Date du jour à Casablanca. */
  today: string;
  sessionOpen: boolean;
  priceOf: (code: string) => number | null;
  /** Fenêtre d'une ligue ; absente pour le portefeuille principal. */
  window?: { startsAt: string; endsAt: string } | null;
}
export interface OrderInput {
  id: string;
  side: Side;
  type: OrderType;
  code: string;
  qty: number;
  limit?: number | null;
}

export const emptyWallet = (capital: number = START_CAPITAL): WalletState => ({
  cash: capital,
  holdings: {},
  orders: [],
  rejected: [],
  trades: [],
  snapshots: [],
});

const cents = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export interface SaleBreakdown {
  gross: number;
  gain: number;
  tax: number;
  net: number;
}
/** L'impôt porte sur le gain, jamais sur le montant de la vente. */
export function saleBreakdown(qty: number, price: number, avg: number): SaleBreakdown {
  const gross = cents(qty * price);
  const gain = cents((price - avg) * qty);
  const tax = gain > 0 ? cents(gain * CAPITAL_GAINS_RATE) : 0;
  return { gross, gain, tax, net: cents(gross - tax) };
}

/** Cours de vente à partir duquel la ligne ne perd rien : le coût moyen, puisque l'impôt ne porte que sur un gain. */
export function targetPrice(avg: number, netReturn: number): number {
  return avg * (1 + (netReturn > 0 ? netReturn / (1 - CAPITAL_GAINS_RATE) : netReturn));
}

export function windowError(ctx: Pick<Context, "now" | "window">): TradeError | null {
  if (!ctx.window) return null;
  const start = Date.parse(ctx.window.startsAt);
  const end = Date.parse(ctx.window.endsAt);
  // Dates illisibles : toute comparaison avec NaN est fausse, donc on ferme explicitement.
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "league-not-started";
  if (ctx.now.getTime() < start) return "league-not-started";
  if (ctx.now.getTime() >= end) return "league-ended";
  return null;
}

/** Liquidités et titres déjà engagés par les ordres en attente. */
export function reserved(state: WalletState, priceOf: Context["priceOf"]): { cash: number; shares: Record<string, number> } {
  let cash = 0;
  const shares: Record<string, number> = {};
  for (const o of state.orders) {
    if (o.side === "buy") cash += o.qty * (o.limit ?? priceOf(o.code) ?? 0);
    else shares[o.code] = (shares[o.code] ?? 0) + o.qty;
  }
  return { cash: cents(cash), shares };
}

export const reaches = (o: Pick<Order, "side" | "limit">, price: number): boolean =>
  o.limit === null || (o.side === "buy" ? price <= o.limit : price >= o.limit);

function fill(state: WalletState, order: Order, price: number, at: string): WalletState | TradeError {
  const held = state.holdings[order.code] ?? { qty: 0, avg: 0 };
  const holdings = { ...state.holdings };
  let cash = state.cash;
  let tax = 0;
  let gain = 0;
  if (order.side === "buy") {
    const cost = cents(order.qty * price);
    if (cost > cash) return "no-cash";
    const qty = held.qty + order.qty;
    holdings[order.code] = { qty, avg: (held.qty * held.avg + order.qty * price) / qty };
    cash = cents(cash - cost);
  } else {
    if (order.qty > held.qty) return "no-shares";
    const sale = saleBreakdown(order.qty, price, held.avg);
    tax = sale.tax;
    gain = sale.gain;
    cash = cents(cash + sale.net);
    if (held.qty === order.qty) delete holdings[order.code];
    else holdings[order.code] = { ...held, qty: held.qty - order.qty };
  }
  const trade: Trade = { id: order.id, side: order.side, code: order.code, qty: order.qty, price, tax, gain, at };
  return { ...state, cash, holdings, trades: [...state.trades, trade].slice(-MAX_TRADES) };
}

export type PlaceResult = { ok: true; state: WalletState; outcome: "filled" | "queued"; trade: Trade | null } | { ok: false; error: TradeError };

export function placeOrder(state: WalletState, input: OrderInput, ctx: Context, isListed: (code: string) => boolean): PlaceResult {
  const fail = (error: TradeError): PlaceResult => ({ ok: false, error });
  if (!isListed(input.code)) return fail("unknown-stock");
  if (!Number.isInteger(input.qty) || input.qty < 1 || input.qty > MAX_QUANTITY) return fail("bad-quantity");
  const limit = input.type === "limit" ? (input.limit ?? null) : null;
  if (input.type === "limit" && (limit === null || !Number.isFinite(limit) || limit <= 0)) return fail("bad-limit");
  const closed = windowError(ctx);
  if (closed) return fail(closed);

  const raw = ctx.priceOf(input.code);
  const price = raw !== null && raw > 0 ? raw : null;
  if (input.type === "market" && price === null) return fail("no-price");

  const order: Order = { id: input.id, side: input.side, type: input.type, code: input.code, qty: input.qty, limit, createdAt: ctx.now.toISOString() };
  const engaged = reserved(state, ctx.priceOf);
  if (order.side === "sell") {
    if (order.qty > (state.holdings[order.code]?.qty ?? 0) - (engaged.shares[order.code] ?? 0)) return fail("no-shares");
  } else {
    // Un ordre limité exécutable tout de suite coûte le cours du moment, pas sa limite.
    const unit = price !== null && ctx.sessionOpen && reaches(order, price) ? price : (limit ?? price!);
    if (cents(order.qty * unit) > cents(state.cash - engaged.cash)) return fail("no-cash");
  }

  if (ctx.sessionOpen && price !== null && reaches(order, price)) {
    const next = fill(state, order, price, ctx.now.toISOString());
    if (typeof next === "string") return fail(next);
    return { ok: true, state: next, outcome: "filled", trade: next.trades[next.trades.length - 1] };
  }
  if (state.orders.length >= MAX_PENDING) return fail("too-many-orders");
  return { ok: true, state: { ...state, orders: [...state.orders, order] }, outcome: "queued", trade: null };
}

/** Exécute ce qui peut l'être, du plus ancien au plus récent. Un ordre devenu impossible est rejeté avec son motif. */
export function settle(state: WalletState, ctx: Context): WalletState {
  if (state.orders.length === 0) return state;
  const closed = windowError(ctx);
  const at = ctx.now.toISOString();
  if (closed === "league-ended") {
    return { ...state, orders: [], rejected: [...state.rejected, ...state.orders.map((order) => ({ order, reason: closed, at }))].slice(-20) };
  }
  if (!ctx.sessionOpen || closed) return state;
  let next = state;
  const left: Order[] = [];
  const rejected: RejectedOrder[] = [];
  for (const order of state.orders) {
    const price = ctx.priceOf(order.code);
    if (price === null || price <= 0 || !reaches(order, price)) {
      left.push(order);
      continue;
    }
    const res = fill(next, order, price, at);
    if (typeof res === "string") rejected.push({ order, reason: res, at });
    else next = res;
  }
  if (left.length === state.orders.length) return state;
  return { ...next, orders: left, rejected: [...next.rejected, ...rejected].slice(-20) };
}

export interface Position {
  code: string;
  qty: number;
  avg: number;
  /** `null` si aucun cours n'est disponible : la ligne est alors valorisée à son coût. */
  price: number | null;
  value: number;
  gain: number | null;
  gainPct: number | null;
}
export interface Valuation {
  cash: number;
  invested: number;
  value: number;
  positions: Position[];
  /** Vrai si au moins une ligne n'a pas de cours. */
  partial: boolean;
}

export function valuate(state: WalletState, priceOf: Context["priceOf"]): Valuation {
  const positions = Object.entries(state.holdings)
    .map(([code, h]): Position => {
      const p = priceOf(code);
      const price = p !== null && p > 0 ? p : null;
      const value = cents(h.qty * (price ?? h.avg));
      return {
        code,
        ...h,
        price,
        value,
        gain: price === null ? null : cents(value - h.qty * h.avg),
        gainPct: price === null || h.avg <= 0 ? null : price / h.avg - 1,
      };
    })
    .sort((a, b) => b.value - a.value);
  const invested = cents(positions.reduce((s, p) => s + p.value, 0));
  return { cash: state.cash, invested, value: cents(state.cash + invested), positions, partial: positions.some((p) => p.price === null) };
}

/** Un point par jour ; celui du jour suit la valeur. On n'enregistre rien tant qu'une ligne n'a pas de cours. */
export function withSnapshot(state: WalletState, ctx: Context, masi: number | null): WalletState {
  const v = valuate(state, ctx.priceOf);
  if (v.partial) return state;
  const last = state.snapshots[state.snapshots.length - 1];
  if (last?.date === ctx.today && last.value === v.value && last.masi === (masi ?? last.masi)) return state;
  const snapshots = state.snapshots.filter((s) => s.date !== ctx.today);
  snapshots.push({ date: ctx.today, value: v.value, masi: masi ?? (last?.date === ctx.today ? last.masi : null) });
  return { ...state, snapshots: snapshots.slice(-750) };
}

export interface PerformancePoint {
  date: string;
  wallet: number;
  masi: number;
}
/** Portefeuille et MASI ramenés à 100 au premier jour où les deux existent. */
export function performanceSeries(snapshots: Snapshot[]): PerformancePoint[] {
  const usable = snapshots.filter((s): s is Snapshot & { masi: number } => s.masi !== null && s.masi > 0 && s.value > 0);
  const base = usable[0];
  if (!base) return [];
  return usable.map((s) => ({ date: s.date, wallet: (s.value / base.value) * 100, masi: (s.masi / base.masi) * 100 }));
}

/** Parts du portefeuille par clé (secteur, valeur…), de la plus grande à la plus petite. */
export function weights(positions: Position[], keyOf: (code: string) => string): { key: string; value: number; share: number }[] {
  const total = positions.reduce((s, p) => s + p.value, 0);
  const sums = new Map<string, number>();
  for (const p of positions) sums.set(keyOf(p.code), (sums.get(keyOf(p.code)) ?? 0) + p.value);
  return [...sums].map(([key, value]) => ({ key, value, share: total > 0 ? value / total : 0 })).sort((a, b) => b.value - a.value);
}
