import { describe, expect, it } from "vitest";
import { COMPANIES, SECTORS, companyOf } from "@/lib/market/companies";
import { changeOf, groupChange, intensity, liquidity, sizeOf, tileText } from "@/lib/market/map";
import { parseQuotes } from "@/lib/market/quotes";
import { layoutMap, shareArea, sharesMoved, squarify, type Rect } from "@/lib/market/treemap";

const area = (r: Rect) => r.w * r.h;
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
// Répartition très inégale, comme la vraie cote : quelques titres font l'essentiel des échanges.
const groups = SECTORS.map((key) => ({ key, items: COMPANIES.filter((c) => c.sector === key).map((c) => ({ key: c.code, value: c.code === "DIA" ? 0 : 4e7 / (1 + COMPANIES.indexOf(c)) ** 2.2 })) }));

describe("carte du marché : géométrie", () => {
  it("des aires exactes, qui remplissent le rectangle", () => {
    const rects = squarify([6, 6, 4, 3, 2, 2, 1], { x: 0, y: 0, w: 600, h: 400 });
    [6, 6, 4, 3, 2, 2, 1].forEach((v, i) => expect(area(rects[i])).toBeCloseTo((v / 24) * 240_000, 4));
  });
  it("taille minimale, puis partage proportionnel du reste", () => {
    const { areas, floored } = shareArea([900, 90, 1, 0], 10_000, 500);
    expect(floored).toEqual([false, false, true, true]);
    expect(areas[2]).toBe(500);
    expect(areas[0] / areas[1]).toBeCloseTo(10);
    expect(areas.reduce((a, b) => a + b)).toBeCloseTo(10_000);
    expect(shareArea([0, 0], 100, 10).areas).toEqual([50, 50]);
  });
  it.each([[944, 700], [1568, 860], [343, 1120], [320, 960]])("toute la cote tient dans %i × %i, sans débord ni chevauchement", (w, h) => {
    const blocks = layoutMap(groups, w, h, { header: 22, min: 1200, gap: 4 });
    const tiles = blocks.flatMap((b) => b.tiles);
    expect(new Set(tiles.map((x) => x.key)).size).toBe(COMPANIES.length);
    for (const x of tiles) {
      expect(tileText(x.key, x.w - 1, x.h - 1), `${x.key} ${x.w}×${x.h}`).not.toBeNull();
      expect(x.x >= 0 && x.y >= 0 && x.x + x.w <= w + 0.01 && x.y + x.h <= h + 0.01).toBe(true);
    }
    let shared = 0;
    tiles.forEach((a, i) => tiles.slice(i + 1).forEach((b) => (shared += overlap(a, b))));
    expect(shared).toBeLessThan(0.01);
    // Au-dessus de la taille minimale, l'aire suit la valeur à 15 % près malgré les bandeaux et les cases élargies.
    const value = new Map(groups.flatMap((g) => g.items.map((i) => [i.key, i.value])));
    const ratios = tiles.filter((x) => !x.floored).map((x) => area(x) / value.get(x.key)!);
    const mean = ratios.reduce((a, b) => a + b) / ratios.length;
    for (const r of ratios) expect(Math.abs(r / mean - 1)).toBeLessThan(0.15);
  });
  it("un petit mouvement ne redessine pas la carte", () => {
    const before = { A: 100, B: 50, C: 1 };
    expect(sharesMoved(before, { A: 100.3, B: 50, C: 1.1 })).toBe(false);
    expect(sharesMoved(before, { A: 110, B: 50, C: 1 })).toBe(true);
    expect(sharesMoved(before, { A: 100, B: 50 })).toBe(true);
    expect(sharesMoved({ A: 0 }, { A: 0 })).toBe(false);
  });
  it("aucune case sans largeur ni hauteur", () => {
    expect(layoutMap(groups, 0, 500)).toEqual([]);
    expect(layoutMap([], 500, 500)).toEqual([]);
  });
});

describe("carte du marché : mesures", () => {
  const quotes = parseQuotes([
    { d: ["ATW", "", 660, -0.5, -9, -10, 1, 1, -2, 0.7, 700_000, 40_000, 60_000] },
    { d: ["NRJ", "", 200, 1, 18, 18, 18, 18, 5, -1, 240_000, null, 6_000] },
    { d: ["LBG", "", 5000, 0, 1, 1, 1, 1, 1, -7, 70_000, null, null] },
  ]);
  const at = (code: string, period: "day" | "week" | "month" | "ytd") => changeOf(period, companyOf(code)!, quotes[code], "2026-12-23");
  it("liquidité : moyenne de 30 séances, puis de 10, puis la séance", () => {
    expect(liquidity(quotes.ATW)).toBe(26_400_000);
    expect(liquidity(quotes.NRJ)).toBe(1_200_000);
    expect(liquidity(quotes.LBG)).toBe(70_000);
    expect(liquidity(undefined)).toBeNull();
    expect(sizeOf("session", companyOf("ATW")!, quotes.ATW)).toBe(700_000);
    expect(sizeOf("liquidity", companyOf("DIA")!, undefined)).toBe(0);
  });
  it("pas de performance sur une période où la société n'était pas cotée", () => {
    expect([at("ATW", "day"), at("ATW", "week"), at("ATW", "month")]).toEqual([-0.5, 0.7, -2]);
    expect([at("LBG", "week"), at("LBG", "month"), at("LBG", "ytd")]).toEqual([-7, null, null]);
    expect(at("NRJ", "month")).toBe(5);
    expect(at("DIA", "day")).toBeNull();
  });
  it("variation d'un secteur pondérée par la capitalisation, couleurs bornées", () => {
    const item = (code: string, change: number | null) => ({ company: companyOf(code)!, quote: quotes[code], change });
    expect(groupChange([item("ATW", 1), item("NRJ", null)])).toBeCloseTo(1);
    expect(groupChange([item("DIA", null)])).toBeNull();
    expect([intensity(-9, 3), intensity(1.5, 3), intensity(0, 3)]).toEqual([-1, expect.closeTo(0.616, 3), 0]);
  });
  it("le texte ne s'affiche que s'il tient dans la case", () => {
    expect(tileText("ATW", 300, 200)).toMatchObject({ code: 36, name: true });
    expect(tileText("ATW", 34, 30)?.change).toBeNull();
    expect(tileText("ATW", 14, 60)).toBeNull();
  });
});
