import { describe, expect, it } from "vitest";
import { emptyWallet, performanceSeries, placeOrder, reserved, saleBreakdown, settle, targetPrice, valuate, weights, withSnapshot, type Context, type OrderInput, type WalletState } from "@/lib/trading/engine";
import { leagueStatus, rankWallets } from "@/lib/trading/leaderboard";

const listed = (c: string) => ["ATW", "IAM"].includes(c);
const ctx = (over: Partial<Context> & { prices?: Record<string, number> } = {}): Context => ({ now: new Date("2026-12-22T10:00:00Z"), today: "2026-12-22", sessionOpen: true, priceOf: (c) => (over.prices ?? { ATW: 500, IAM: 100 })[c] ?? null, ...over });
let n = 0;
const order = (over: Partial<OrderInput> = {}): OrderInput => ({ id: `o${n++}`, side: "buy", type: "market", code: "ATW", qty: 10, ...over });
const ok = (s: WalletState, o: OrderInput, c = ctx()): WalletState => {
  const r = placeOrder(s, o, c, listed);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const err = (s: WalletState, o: OrderInput, c = ctx()) => {
  const r = placeOrder(s, o, c, listed);
  return r.ok ? null : r.error;
};

describe("impôt", () => {
  it("porte sur le gain, jamais sur la vente", () => {
    expect(saleBreakdown(10, 120, 100)).toEqual({ gross: 1200, gain: 200, tax: 30, net: 1170 });
    expect(saleBreakdown(10, 80, 100)).toEqual({ gross: 800, gain: -200, tax: 0, net: 800 });
  });
  it("le cours cible rend le gain net demandé", () => {
    const p = targetPrice(400, 0.1);
    expect((saleBreakdown(50, p, 400).net - 20000) / 20000).toBeCloseTo(0.1, 4);
    expect(targetPrice(400, 0)).toBe(400);
  });
});

describe("ordres", () => {
  it("achat puis vente : liquidités, coût moyen, impôt", () => {
    let s = ok(emptyWallet(), order());
    expect(s.cash).toBe(95_000);
    s = ok(s, order(), ctx({ prices: { ATW: 600 } }));
    expect(s.holdings.ATW).toEqual({ qty: 20, avg: 550 });
    s = ok(s, order({ side: "sell", qty: 20 }), ctx({ prices: { ATW: 650 } }));
    expect(s.holdings.ATW).toBeUndefined();
    expect(s.cash).toBe(89_000 + 13_000 - 300);
    expect(s.trades.at(-1)).toMatchObject({ gain: 2000, tax: 300 });
  });
  it("refuse les saisies impossibles", () => {
    const s = emptyWallet();
    expect(err(s, order({ code: "XXX" }))).toBe("unknown-stock");
    for (const qty of [0, -5, 1.5, NaN, Infinity, 2e6]) expect(err(s, order({ qty }))).toBe("bad-quantity");
    for (const limit of [null, 0, -1, NaN]) expect(err(s, order({ type: "limit", limit }))).toBe("bad-limit");
    expect(err(s, order({ qty: 201 }))).toBe("no-cash");
    expect(err(s, order({ side: "sell" }))).toBe("no-shares");
    expect(err(s, order(), ctx({ prices: {} }))).toBe("no-price");
  });
  it("hors séance l'ordre attend, puis s'exécute au cours de l'ouverture", () => {
    const s = ok(emptyWallet(), order(), ctx({ sessionOpen: false }));
    expect(s.orders).toHaveLength(1);
    expect(s.cash).toBe(100_000);
    expect(settle(s, ctx({ sessionOpen: false }))).toBe(s);
    const done = settle(s, ctx({ prices: { ATW: 510 } }));
    expect(done.orders).toHaveLength(0);
    expect(done.holdings.ATW).toEqual({ qty: 10, avg: 510 });
  });
  it("ce qui est engagé n'est plus disponible", () => {
    const closed = ctx({ sessionOpen: false });
    let s = ok(emptyWallet(), order({ qty: 150 }), closed);
    expect(reserved(s, closed.priceOf).cash).toBe(75_000);
    expect(err(s, order({ qty: 60 }), closed)).toBe("no-cash");
    s = ok(ok(emptyWallet(), order()), order({ side: "sell", qty: 6 }), closed);
    expect(err(s, order({ side: "sell", qty: 5 }), closed)).toBe("no-shares");
  });
  it("un ordre limité n'est jamais exécuté moins bien que sa limite", () => {
    const s = ok(emptyWallet(), order({ type: "limit", limit: 480 }));
    expect(s.orders).toHaveLength(1);
    expect(settle(s, ctx({ prices: { ATW: 481 } })).orders).toHaveLength(1);
    expect(settle(s, ctx({ prices: { ATW: 470 } })).trades[0].price).toBe(470);
    // Déjà atteint : exécuté au cours, pas à la limite.
    expect(ok(emptyWallet(), order({ type: "limit", limit: 700, qty: 200 })).trades[0].price).toBe(500);
  });
  it("un ordre devenu trop cher est rejeté avec son motif, sans toucher au reste", () => {
    const s = ok(emptyWallet(), order({ qty: 200 }), ctx({ sessionOpen: false }));
    const done = settle(s, ctx({ prices: { ATW: 501 } }));
    expect(done.rejected[0].reason).toBe("no-cash");
    expect(done.cash).toBe(100_000);
  });
  it("respecte la fenêtre d'une ligue", () => {
    const window = { startsAt: "2026-12-23T00:00:00Z", endsAt: "2026-12-30T00:00:00Z" };
    expect(err(emptyWallet(), order(), ctx({ window }))).toBe("league-not-started");
    expect(err(emptyWallet(), order(), ctx({ window, now: new Date("2026-12-30T00:00:00Z") }))).toBe("league-ended");
    expect(err(emptyWallet(), order(), ctx({ window: { startsAt: "?", endsAt: "?" } }))).toBe("league-not-started");
    const s = ok(emptyWallet(), order(), ctx({ sessionOpen: false }));
    expect(settle(s, ctx({ window, now: new Date("2027-01-01T10:00:00Z") })).rejected[0].reason).toBe("league-ended");
  });
  it("ne crée ni ne détruit d'argent au fil de 500 ordres", () => {
    let s = emptyWallet();
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let expected = 100_000;
    for (let i = 0; i < 500; i++) {
      const price = Math.round((400 + rnd() * 200) * 100) / 100;
      const r = placeOrder(s, order({ side: rnd() < 0.5 ? "buy" : "sell", qty: 1 + Math.floor(rnd() * 30) }), ctx({ prices: { ATW: price } }), listed);
      if (!r.ok || !r.trade) continue;
      expected += r.trade.side === "buy" ? -r.trade.qty * price : r.trade.qty * price - r.trade.tax;
      s = r.state;
      expect(s.cash).toBeGreaterThanOrEqual(0);
    }
    expect(s.cash).toBeCloseTo(expected, 1);
    expect(s.trades.length).toBeGreaterThan(100);
  });
});

describe("valorisation", () => {
  it("sans cours, la ligne compte à son coût et le point du jour est suspendu", () => {
    const s = ok(emptyWallet(), order());
    const v = valuate(s, () => null);
    expect(v).toMatchObject({ value: 100_000, partial: true });
    expect(withSnapshot(s, ctx({ prices: {} }), 100)).toBe(s);
  });
  it("un seul point par jour, base 100 commune", () => {
    let s = withSnapshot(emptyWallet(), ctx(), 20_000);
    expect(withSnapshot(s, ctx(), 20_000)).toBe(s);
    s = withSnapshot({ ...s, cash: 110_000 }, ctx({ today: "2026-12-23" }), 21_000);
    const series = performanceSeries(s.snapshots);
    expect(series).toHaveLength(2);
    expect(series[1].wallet).toBeCloseTo(110);
    expect(series[1].masi).toBeCloseTo(105);
  });
  it("parts par secteur", () => {
    const s = ok(ok(emptyWallet(), order()), order({ code: "IAM", qty: 50 }));
    expect(weights(valuate(s, ctx().priceOf).positions, (c) => c).map((w) => w.share)).toEqual([0.5, 0.5]);
  });
});

describe("classement", () => {
  it("trie par performance, partage le rang des ex æquo, ne divulgue rien", () => {
    const e = (userId: string, name: string, cash: number, startCapital = 100_000) => ({ userId, name, startCapital, state: { ...emptyWallet(), cash } });
    const rows = rankWallets([e("1", "Zed", 100_000), e("2", "Amine", 100_000), e("3", "Sara", 60_000, 50_000)], () => null, "2");
    expect(rows.map((r) => [r.rank, r.name, r.self])).toEqual([[1, "Sara", false], [2, "Amine", true], [2, "Zed", false]]);
    expect(JSON.stringify(rows)).not.toContain("userId");
  });
  it("statut d'une ligue", () => {
    const l = { startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-31T00:00:00Z" };
    expect(["2026-11-30", "2026-12-10", "2026-12-31"].map((d) => leagueStatus(l, new Date(`${d}T00:00:00Z`)))).toEqual(["upcoming", "running", "ended"]);
  });
});
