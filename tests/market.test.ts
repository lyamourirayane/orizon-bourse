import { describe, expect, it } from "vitest";
import { COMPANIES, INDEX_CLOSE_2025, SECTOR_LABELS, companyOf, isFloat } from "@/lib/market/companies";
import { marketCap, metricGroups, per26 } from "@/lib/market/metrics";
import { normalizeCode, parseHistory, parseQuotes, sinceListing, ytdOf } from "@/lib/market/quotes";
import { sessionAt } from "@/lib/market/session";
import { filterRows, movers, sortRows, stockRow } from "@/lib/market/table";
import { fromLocalField, toLocalField } from "@/lib/leagues-time";
import { parseWorldBank } from "@/lib/macro";

describe("données de la cote", () => {
  it("82 valeurs complètes, hors manques connus", () => {
    expect(COMPANIES).toHaveLength(82);
    expect(new Set(COMPANIES.map((c) => c.code)).size).toBe(82);
    expect(COMPANIES.filter((c) => !(c.sector in SECTOR_LABELS) || !c.about.fr || !c.about.en || !c.about.ar)).toEqual([]);
    expect(COMPANIES.filter((c) => !c.mode).map((c) => c.code)).toEqual(["S2M"]);
    expect(COMPANIES.filter((c) => !c.close2025).map((c) => c.code).sort()).toEqual(["DIA", "DLM", "LBG", "LPH", "NRJ", "S2M"]);
    expect(COMPANIES.filter((c) => !c.shareholders).map((c) => c.code)).toEqual(["CRS", "LPH", "NRJ"]);
  });
  it("chaque répartition du capital totalise 100 %", () => {
    expect(COMPANIES.filter((c) => c.shareholders && Math.abs(c.shareholders.reduce((s, h) => s + h.pct, 0) - 100) > 0.5).map((c) => c.code)).toEqual([]);
    expect(isFloat("Divers actionnaires")).toBe(true);
  });
});

const row = (d: (string | number | null)[]) => ({ d });
describe("cours", () => {
  it("ignore les lignes inconnues, nulles ou illisibles", () => {
    const q = parseQuotes([row(["ATW", "Attijariwafa", 700, 1.2, 5]), row(["IAM", "", 0, 1, 1]), row(["ZZZ", "", 10, 1, 1]), row(["MSI20", "", 1500, null, null])]);
    expect(Object.keys(q)).toEqual(["ATW", "MASI20"]);
    expect(q.MASI20.change).toBeNull();
    expect(normalizeCode("MASI_20")).toBe("MASI20");
  });
  it("historique : cours déduits des performances, dans l'ordre des dates", () => {
    const h = parseHistory([row(["ATW", "", 110, 0, 10, 10, null, -45, 0, 10])], new Date("2026-12-22T10:00:00Z")).ATW;
    expect(h.map((p) => p.date)).toEqual([...h.map((p) => p.date)].sort());
    expect(h[0].close).toBe(100);
    expect(h.at(-1)).toEqual({ date: "2026-12-22", close: 110 });
    expect(h.some((p) => p.close === 200)).toBe(true);
  });
  it("performance annuelle : référence 2025 valable en 2026 seulement", () => {
    const q = { price: INDEX_CLOSE_2025.MASI * 1.1, change: 0, ytd: 3 };
    expect(ytdOf("MASI", q, 2026)).toBeCloseTo(10);
    expect(ytdOf("MASI", q, 2027)).toBe(3);
    expect(ytdOf("DLM", q, 2026)).toBe(3);
  });
});

describe("sociétés introduites dans l'année", () => {
  const q = { price: 200, change: 1, ytd: 45 };
  it("aucun cours avant l'introduction", () => {
    const now = new Date("2026-12-22T10:00:00Z");
    const h = parseHistory([row(["NRJ", "", 200, 1, 40, 40, 40, 40, 10, 5]), row(["LPH", "", 320, 1, -5, -5, -5, -5, -5, 2])], now);
    expect(h.NRJ.map((p) => p.date)).toEqual(["2026-11-16", "2026-11-22", "2026-12-15", "2026-12-22"]);
    expect(h.NRJ[0].close).toBe(143);
    expect(h.LPH.map((p) => p.date)).toEqual(["2026-11-25", "2026-12-15", "2026-12-22"]);
  });
  it("performance depuis l'introduction, puis depuis janvier l'année suivante", () => {
    expect(ytdOf("NRJ", q, 2026)).toBeNull();
    expect(sinceListing("NRJ", q, 2026)).toBeCloseTo(39.86, 2);
    expect(ytdOf("NRJ", q, 2027)).toBe(45);
    expect(sinceListing("NRJ", q, 2027)).toBeNull();
    expect(sinceListing("ATW", q, 2026)).toBeNull();
  });
  it("capitalisation au cours du moment", () => {
    expect(marketCap(companyOf("NRJ")!.metrics, 143)).toBe(1_876_875_000);
    expect(marketCap(companyOf("LBG")!.metrics, 5019)).toBe(11_167_932_489);
    expect(marketCap(companyOf("LPH")!.metrics, 341)).toBe(5_904_662_225);
  });
});

describe("ratios et tableau", () => {
  it("un cours absent ne produit aucun ratio de valorisation", () => {
    const m = companyOf("ATW")!.metrics;
    expect(metricGroups(m, null).some((g) => g.title === "Valorisation")).toBe(false);
    expect(per26(m, 0)).toBeNull();
  });
  it("les valeurs sans mesure restent en bas dans les deux sens", () => {
    const rows = COMPANIES.slice(0, 3).map((c, i) => stockRow(c, i === 1 ? {} : { [c.code]: { price: 100 + i, change: i - 1, ytd: null } }, 2027));
    for (const desc of [true, false]) expect(sortRows(rows, { key: "price", desc }).at(-1)!.price).toBeNull();
    expect(movers(rows).down).toHaveLength(1);
    expect(movers(rows).up).toHaveLength(1);
  });
  it("recherche sans accent, par nom ou code", () => {
    const rows = COMPANIES.map((c) => stockRow(c, {}, 2026));
    const find = (query: string) => filterRows(rows, { query, sector: "all", mode: "all", favourites: null }).map((r) => r.company.code);
    expect(find("atw")).toContain("ATW");
    expect(find("attijari")).toContain("ATW");
    for (const q of ["lbg", "LBV", "label'vie", "labelvie"]) expect(find(q)).toEqual(["LBG"]);
    expect(find("introuvable")).toEqual([]);
  });
});

describe("séance", () => {
  const at = (iso: string) => sessionAt(new Date(iso));
  it("bornes de la séance, en heure de Casablanca", () => {
    expect(at("2026-12-22T09:29:00Z").state).toBe("preopen");
    expect(at("2026-12-22T09:30:00Z").open).toBe(true);
    expect(at("2026-12-22T15:29:00Z").open).toBe(true);
    expect(at("2026-12-22T15:30:00Z")).toMatchObject({ state: "closed", nextOpen: "2026-12-23" });
  });
  it("GMT toute l'année depuis le 20 septembre 2026, GMT+1 avant", () => {
    expect(at("2026-09-18T09:00:00Z").time).toBe("10:00");
    expect(at("2026-09-21T09:00:00Z").time).toBe("09:00");
    expect(at("2027-07-01T09:00:00Z").time).toBe("09:00");
  });
  it("week-end et jours fériés", () => {
    expect(at("2026-12-25T16:00:00Z").nextOpen).toBe("2026-12-28");
    expect(at("2026-11-18T10:00:00Z")).toMatchObject({ state: "holiday", nextOpen: "2026-11-19" });
    expect(at("2026-12-31T16:00:00Z").nextOpen).toBe("2027-01-04");
  });
  it("dates de ligue : aller et retour", () => {
    expect(fromLocalField("2026-12-22T09:30")).toBe("2026-12-22T09:30:00.000Z");
    expect(fromLocalField("2026-07-02T09:30")).toBe("2026-07-02T08:30:00.000Z");
    expect(toLocalField("2026-12-22T09:30:00Z")).toBe("2026-12-22T09:30");
    expect(fromLocalField("demain")).toBeNull();
  });
});

it("Banque mondiale : null n'est pas zéro", () => {
  expect(parseWorldBank([{}, [{ date: "2024", value: 1 }, { date: "2023", value: null }, { date: "2022", value: 6.6 }]])).toEqual([{ period: "2022", value: 6.6 }, { period: "2024", value: 1 }]);
  expect(parseWorldBank({ message: "erreur" })).toEqual([]);
});
