import { describe, expect, it } from "vitest";
import { COMPANIES, companyName, companyOf } from "@/lib/market/companies";
import { MERGERS, currentCodes, currentKeywords } from "@/lib/market/mergers";
import { extractKeywords } from "@/lib/news/keywords";
import { emptyWallet, valuate, type Order, type WalletState } from "@/lib/trading/engine";
import { applyMergers } from "@/lib/trading/mergers";

const now = new Date("2026-12-23T10:00:00Z");
const wallet = (over: Partial<WalletState>): WalletState => ({ ...emptyWallet(), ...over });
const order = (id: string, code: string): Order => ({ id, side: "buy", type: "limit", code, qty: 1, limit: 100, createdAt: now.toISOString() });

describe("fusion de Label'Vie dans LabelVie Groupe", () => {
  it("l'ancien titre a quitté la cote, son nom reste lisible", () => {
    expect(companyOf("LBV")).toBeUndefined();
    expect(companyName("LBV")).toBe("Label'Vie");
    expect(Object.values(MERGERS).filter((m) => !COMPANIES.some((c) => c.code === m.to))).toEqual([]);
  });
  it("parité exacte : 22 actions en donnent 16, sans vente ni impôt", () => {
    const s = applyMergers(wallet({ cash: 1000, holdings: { LBV: { qty: 22, avg: 4000 }, ATW: { qty: 3, avg: 600 } } }), now);
    expect(s.holdings).toEqual({ ATW: { qty: 3, avg: 600 }, LBG: { qty: 16, avg: 5500 } });
    expect(s.cash).toBe(1000);
    expect(s.trades).toEqual([]);
  });
  it("la fraction restante est vendue au cours d'admission, impôt sur le gain compris", () => {
    // 10 actions = 7,2727 nouvelles : 7 gardées, 3/11 vendus. Coût 3 000 × 11 / 8 = 4 125.
    const s = applyMergers(wallet({ cash: 0, holdings: { LBV: { qty: 10, avg: 3000 } } }), now);
    expect(s.holdings).toEqual({ LBG: { qty: 7, avg: 4125 } });
    expect(s.trades).toHaveLength(1);
    expect(s.trades[0]).toMatchObject({ code: "LBG", side: "sell", price: 5019, gain: 243.82, tax: 36.57 });
    expect(s.cash).toBe(1332.25);
    // Le coût des titres gardés plus celui de la fraction redonne le coût de départ.
    expect(7 * 4125 + s.trades[0].qty * 4125).toBeCloseTo(30_000, 6);
  });
  it("une seule action devient entièrement des liquidités, à perte sans impôt", () => {
    const s = applyMergers(wallet({ cash: 0, holdings: { LBV: { qty: 1, avg: 4683 } } }), now);
    expect(s.holdings).toEqual({});
    expect(s.trades[0].tax).toBe(0);
    expect(s.cash).toBeCloseTo((5019 * 8) / 11, 2);
  });
  it("se cumule avec des titres déjà détenus et conserve la valeur au cours d'admission", () => {
    const before = wallet({ holdings: { LBV: { qty: 11, avg: 4000 }, LBG: { qty: 8, avg: 5000 } } });
    const s = applyMergers(before, now);
    expect(s.holdings.LBG).toEqual({ qty: 16, avg: 5250 });
    expect(valuate(s, () => 5019).value).toBe(100_000 + 16 * 5019);
  });
  it("annule les ordres en attente sur l'ancien titre seulement", () => {
    const s = applyMergers(wallet({ orders: [order("a", "LBV"), order("b", "ATW")] }), now);
    expect(s.orders.map((o) => o.id)).toEqual(["b"]);
    expect(s.rejected).toMatchObject([{ order: { id: "a" }, reason: "merged" }]);
  });
  it("ne s'applique qu'une fois et ne touche pas aux autres portefeuilles", () => {
    const once = applyMergers(wallet({ holdings: { LBV: { qty: 10, avg: 3000 } } }), now);
    expect(applyMergers(once, now)).toBe(once);
    const other = wallet({ holdings: { ATW: { qty: 1, avg: 1 } } });
    expect(applyMergers(other, now)).toBe(other);
  });
  it("favoris et actualités suivent", () => {
    expect(currentCodes(["ATW", "LBV", "LBG"])).toEqual(["ATW", "LBG"]);
    expect(currentKeywords(["c:LBV", "t:ipo"])).toEqual(["c:LBG", "t:ipo"]);
    for (const title of ["Label'Vie ouvre un magasin", "LabelVie Groupe entre en Bourse"]) expect(extractKeywords(title, "")).toContain("c:LBG");
  });
});
