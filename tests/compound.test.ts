import { describe, expect, it } from "vitest";
import {
  compareRates, contributionForYear, DEFAULT_COMPOUND_PARAMS, fisherRealRate, growthSeries, monthlyRate, realValue,
  simulateCompound, type CompoundParams,
} from "@/lib/finance/compound";

const base = (p: Partial<CompoundParams>): CompoundParams => ({
  ...DEFAULT_COMPOUND_PARAMS,
  initialCapital: 0,
  contribution: 0,
  contributionGrowth: 0,
  inflationRate: 0,
  ...p,
});

describe("cas de référence de la spec", () => {
  it("10 000 MAD, 0 versement, 5 %, 10 ans, capitalisation annuelle → 16 288,95", () => {
    const r = simulateCompound(base({ initialCapital: 10_000, annualRate: 0.05, years: 10, compounding: "annual" }));
    expect(r.finalNominal).toBeCloseTo(16288.95, 2);
    expect(r.totalContributed).toBe(10_000);
    expect(r.totalInterest).toBeCloseTo(6288.95, 2);
  });

  it("1 000/mois fin de période à 0 % → capital = total versé", () => {
    const r = simulateCompound(base({ contribution: 1000, annualRate: 0, years: 15 }));
    expect(r.finalNominal).toBe(180_000);
    expect(r.totalContributed).toBe(180_000);
    expect(r.totalInterest).toBe(0);
    expect(r.interestShare).toBe(0);
  });
});

describe("taux mensuel : actuariel vs proportionnel", () => {
  it("actuariel : 12 mois capitalisés redonnent exactement r", () => {
    expect(Math.pow(1 + monthlyRate(0.07, "actuarial"), 12) - 1).toBeCloseTo(0.07, 12);
  });
  it("proportionnel : r/12, effectif supérieur à r", () => {
    expect(monthlyRate(0.12, "proportional")).toBe(0.01);
    expect(Math.pow(1.01, 12) - 1).toBeGreaterThan(0.12);
  });
  it("capital seul, capitalisation mensuelle actuarielle = (1 + r)^n, comme l'annuelle", () => {
    const monthly = simulateCompound(base({ initialCapital: 10_000, annualRate: 0.05, years: 10 }));
    expect(monthly.finalNominal).toBeCloseTo(10_000 * 1.05 ** 10, 6);
  });
  it("capital seul, proportionnel = (1 + r/12)^(12n)", () => {
    const r = simulateCompound(base({ initialCapital: 10_000, annualRate: 0.06, years: 10, rateConvention: "proportional" }));
    expect(r.finalNominal).toBeCloseTo(10_000 * (1 + 0.06 / 12) ** 120, 6);
  });
});

describe("formules fermées d'annuités", () => {
  const r = 0.07;
  const m = Math.pow(1 + r, 1 / 12) - 1;
  const n = 20 * 12;
  const annuity = (1000 * (Math.pow(1 + m, n) - 1)) / m;

  it("versements mensuels en fin de mois", () => {
    expect(simulateCompound(base({ contribution: 1000, annualRate: r, years: 20 })).finalNominal).toBeCloseTo(annuity, 6);
  });
  it("versements mensuels en début de mois = annuité × (1 + m)", () => {
    const res = simulateCompound(base({ contribution: 1000, annualRate: r, years: 20, timing: "start" }));
    expect(res.finalNominal).toBeCloseTo(annuity * (1 + m), 6);
  });
  it("versements annuels en fin d'année, capitalisation annuelle", () => {
    const res = simulateCompound(base({ contribution: 1000, contributionFrequency: "annual", annualRate: 0.05, years: 10, compounding: "annual" }));
    expect(res.finalNominal).toBeCloseTo((1000 * (1.05 ** 10 - 1)) / 0.05, 6); // 12 577,89
  });
  it("versements annuels en début d'année = annuité × (1 + r)", () => {
    const res = simulateCompound(base({ contribution: 1000, contributionFrequency: "annual", timing: "start", annualRate: 0.05, years: 10, compounding: "annual" }));
    expect(res.finalNominal).toBeCloseTo(((1000 * (1.05 ** 10 - 1)) / 0.05) * 1.05, 6);
  });
  it("capitalisation annuelle avec versements mensuels : intérêts simples dans l'année", () => {
    // 1 an, 1 000 en fin de chaque mois, 12 % : intérêts = 1000 × 0,01 × (0+1+…+11) = 660.
    const res = simulateCompound(base({ contribution: 1000, annualRate: 0.12, years: 1, compounding: "annual" }));
    expect(res.finalNominal).toBeCloseTo(12_660, 8);
  });
});

describe("augmentation annuelle des versements", () => {
  it("le versement augmente chaque année (composé)", () => {
    expect(contributionForYear({ contribution: 1000, contributionGrowth: 0.03 }, 1)).toBe(1000);
    expect(contributionForYear({ contribution: 1000, contributionGrowth: 0.03 }, 3)).toBeCloseTo(1060.9, 10);
  });
  it("total versé = somme géométrique, à 0 % capital = versé", () => {
    const res = simulateCompound(base({ contribution: 1000, contributionGrowth: 0.03, annualRate: 0, years: 10 }));
    const expected = 12_000 * ((1.03 ** 10 - 1) / 0.03);
    expect(res.totalContributed).toBeCloseTo(expected, 6);
    expect(res.finalNominal).toBeCloseTo(expected, 6);
    expect(res.rows[1].contributedInYear).toBeCloseTo(12_360, 8);
  });
});

describe("inflation", () => {
  it("valeur réelle = V / (1 + i)^t (exemple de la spec)", () => {
    expect(realValue(500_000, 0.02, 20)).toBeCloseTo(336_485.67, 1);
  });
  it("taux réel de Fisher exact", () => {
    expect(fisherRealRate(0.07, 0.02)).toBeCloseTo(0.0490196, 6);
    expect(fisherRealRate(0.02, 0.02)).toBe(0);
  });
  it("résultat : réel, perte de pouvoir d'achat, lignes annuelles", () => {
    const res = simulateCompound(base({ initialCapital: 100_000, annualRate: 0.05, years: 10, inflationRate: 0.03 }));
    expect(res.finalReal).toBeCloseTo(res.finalNominal / 1.03 ** 10, 8);
    expect(res.inflationLoss).toBeCloseTo(res.finalNominal - res.finalReal, 8);
    expect(res.rows[4].real).toBeCloseTo(res.rows[4].nominal / 1.03 ** 5, 8);
    expect(res.realRate).toBeCloseTo(1.05 / 1.03 - 1, 12);
  });
  it("sans inflation, réel = nominal", () => {
    const res = simulateCompound(base({ initialCapital: 1000, annualRate: 0.05, years: 5 }));
    expect(res.finalReal).toBe(res.finalNominal);
  });
});

describe("cohérence des lignes et cas limites", () => {
  const res = simulateCompound(base({ initialCapital: 5000, contribution: 500, annualRate: 0.06, years: 30, contributionGrowth: 0.02 }));
  it("invariant : versé cumulé + intérêts cumulés = capital, chaque année", () => {
    for (const row of res.rows) expect(row.contributedCumulative + row.interestCumulative).toBeCloseTo(row.nominal, 6);
    expect(res.rows).toHaveLength(30);
  });
  it("taux négatif : le capital fond", () => {
    const neg = simulateCompound(base({ initialCapital: 10_000, annualRate: -0.05, years: 2 }));
    expect(neg.finalNominal).toBeCloseTo(10_000 * 0.95 ** 2, 6);
    expect(neg.totalInterest).toBeLessThan(0);
  });
  it("tout à zéro : pas de NaN", () => {
    const z = simulateCompound(base({ years: 1, annualRate: 0 }));
    expect(z.finalNominal).toBe(0);
    expect(z.interestShare).toBe(0);
  });
  it("série de graphe : point de départ puis une valeur par année", () => {
    const s = growthSeries(base({ initialCapital: 5000, contribution: 100, annualRate: 0.05, years: 3 }));
    expect(s).toHaveLength(4);
    expect(s[0]).toEqual({ year: 0, contributed: 5000, interest: 0, nominal: 5000, real: 5000 });
  });
  it("comparateur : même plan, taux différents, ordre respecté", () => {
    const pts = compareRates(base({ contribution: 1000, years: 10 }), [{ id: "a", rate: 0.02 }, { id: "b", rate: 0.1 }]);
    expect(pts).toHaveLength(11);
    expect(pts[10].b).toBeGreaterThan(pts[10].a);
    expect(pts[0]).toEqual({ year: 0, a: 0, b: 0 });
  });
});
