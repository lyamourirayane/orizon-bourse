import { describe, expect, it } from "vitest";
import {
  annualizeMonthly,
  buildSchedule,
  debtRatio,
  earlyRepaymentImpact,
  monthlyPayment,
  solvePeriodicRate,
  summarizeLoan,
  yearlyBreakdown,
  type LoanParams,
} from "@/lib/finance/loan";

const base: LoanParams = {
  principal: 1_000_000,
  months: 240,
  annualRate: 0.04,
  fees: 0,
  insuranceRate: 0,
  insuranceBase: "initial",
  vatRate: 0,
  deferralMonths: 0,
  deferralType: "partial",
};

describe("monthlyPayment", () => {
  it("1 000 000 MAD à 4 % sur 20 ans ≈ 6 059,80", () => {
    expect(monthlyPayment(1_000_000, 0.04, 240)).toBeCloseTo(6059.8, 1);
  });
  it("taux nul : capital / n", () => {
    expect(monthlyPayment(120_000, 0, 120)).toBe(1000);
  });
  it("durée nulle : 0", () => {
    expect(monthlyPayment(1000, 0.05, 0)).toBe(0);
  });
});

describe("buildSchedule", () => {
  it("solde exactement le capital, sans résidu", () => {
    const rows = buildSchedule(base);
    expect(rows).toHaveLength(240);
    const repaid = rows.reduce((a, r) => a + r.principal, 0);
    expect(repaid).toBeCloseTo(1_000_000, 6);
    expect(rows.at(-1)!.remaining).toBe(0);
    expect(rows[0].interest).toBeCloseTo(1_000_000 * 0.04 / 12, 6);
  });

  it("taux nul : aucun intérêt", () => {
    const s = summarizeLoan({ ...base, annualRate: 0, months: 12, principal: 12_000 });
    expect(s.totalInterest).toBe(0);
    expect(s.rows.every((r) => r.payment === 1000)).toBe(true);
    expect(s.taeg).toBeCloseTo(0, 8);
  });

  it("TVA = 10 % des intérêts de chaque échéance", () => {
    const rows = buildSchedule({ ...base, vatRate: 0.1 });
    for (const r of rows.slice(0, 5)) expect(r.vat).toBeCloseTo(r.interest * 0.1, 10);
  });

  it("assurance sur capital initial constante, sur CRD dégressive", () => {
    const initial = buildSchedule({ ...base, insuranceRate: 0.0036 });
    expect(initial[0].insurance).toBeCloseTo(300, 8);
    expect(initial.at(-1)!.insurance).toBeCloseTo(300, 8);
    const remaining = buildSchedule({ ...base, insuranceRate: 0.0036, insuranceBase: "remaining" });
    expect(remaining[0].insurance).toBeCloseTo(300, 8);
    expect(remaining.at(-1)!.insurance).toBeLessThan(remaining[0].insurance);
  });

  it("différé partiel : intérêts seuls, capital inchangé", () => {
    const rows = buildSchedule({ ...base, deferralMonths: 6, deferralType: "partial" });
    expect(rows).toHaveLength(240);
    expect(rows[5].phase).toBe("deferral");
    expect(rows[5].principal).toBe(0);
    expect(rows[5].remaining).toBe(1_000_000);
    expect(rows[5].payment).toBeCloseTo(1_000_000 * 0.04 / 12, 6);
    expect(rows.at(-1)!.remaining).toBe(0);
  });

  it("différé total : intérêts capitalisés", () => {
    const rows = buildSchedule({ ...base, deferralMonths: 12, deferralType: "total" });
    expect(rows[11].remaining).toBeCloseTo(1_000_000 * Math.pow(1 + 0.04 / 12, 12), 4);
    expect(rows[0].payment).toBe(0);
    expect(rows.at(-1)!.remaining).toBe(0);
  });
});

describe("TAEG", () => {
  it("sans frais ni assurance ni TVA : taux actuariel équivalent", () => {
    const s = summarizeLoan(base);
    expect(s.taegMeta.converged).toBe(true);
    expect(s.taeg).toBeCloseTo(Math.pow(1 + 0.04 / 12, 12) - 1, 8);
  });

  it("TAEG > taux nominal avec des frais", () => {
    const s = summarizeLoan({ ...base, fees: 10_000 });
    expect(s.taeg).toBeGreaterThan(0.04);
    expect(s.taeg).toBeGreaterThan(summarizeLoan(base).taeg);
  });

  it("frais + assurance + TVA augmentent le TAEG", () => {
    const s = summarizeLoan({ ...base, fees: 5000, insuranceRate: 0.004, vatRate: 0.1 });
    expect(s.taeg).toBeGreaterThan(0.045);
    expect(s.totalCost).toBeCloseTo(s.totalInterest + s.totalVat + s.totalInsurance + 5000, 6);
  });

  it("Newton converge rapidement ; la VAN au taux trouvé est nulle", () => {
    const flows = Array.from({ length: 60 }, () => 2000);
    const res = solvePeriodicRate(100_000, flows);
    expect(res.converged).toBe(true);
    expect(res.method).toBe("newton");
    expect(res.iterations).toBeLessThan(20);
    const npv = flows.reduce((a, cf, k) => a + cf / Math.pow(1 + res.monthlyRate, k + 1), 0);
    expect(npv).toBeCloseTo(100_000, 6);
  });

  it("repli bissection quand Newton part hors domaine", () => {
    // Point de départ absurde : Newton sort du domaine, la bissection prend le relais.
    const flows = Array.from({ length: 12 }, () => 1000);
    const res = solvePeriodicRate(11_000, flows, -0.98);
    expect(res.converged).toBe(true);
    const npv = flows.reduce((a, cf, k) => a + cf / Math.pow(1 + res.monthlyRate, k + 1), 0);
    expect(npv).toBeCloseTo(11_000, 4);
  });

  it("annualisation", () => {
    expect(annualizeMonthly(0.01)).toBeCloseTo(0.126825, 6);
  });
});

describe("remboursement anticipé", () => {
  it("mode durée : même mensualité, durée raccourcie, intérêts économisés", () => {
    const impact = earlyRepaymentImpact(base, { afterMonth: 60, amount: 200_000, mode: "reduce-duration" });
    expect(impact.monthsSaved).toBeGreaterThan(40);
    expect(impact.interestSaved).toBeGreaterThan(0);
    const s = summarizeLoan(base, { afterMonth: 60, amount: 200_000, mode: "reduce-duration" });
    expect(s.rows.at(-1)!.remaining).toBe(0);
    expect(s.rows[70].principal + s.rows[70].interest).toBeCloseTo(monthlyPayment(1_000_000, 0.04, 240), 6);
  });

  it("mode mensualité : même durée, mensualité réduite", () => {
    const impact = earlyRepaymentImpact(base, { afterMonth: 60, amount: 200_000, mode: "reduce-payment" });
    expect(impact.monthsSaved).toBe(0);
    expect(impact.newInstallment).toBeLessThan(monthlyPayment(1_000_000, 0.04, 240));
    expect(impact.interestSaved).toBeGreaterThan(0);
  });

  it("remboursement total : le prêt s'arrête", () => {
    const s = summarizeLoan(base, { afterMonth: 12, amount: 5_000_000, mode: "reduce-duration" });
    expect(s.effectiveMonths).toBe(12);
    expect(s.rows.at(-1)!.remaining).toBe(0);
  });
});

describe("divers", () => {
  it("taux d'endettement", () => {
    expect(debtRatio(6000, 15000)).toBeCloseTo(0.4, 10);
    expect(debtRatio(6000, 0)).toBeNull();
  });
  it("regroupement annuel", () => {
    const years = yearlyBreakdown(buildSchedule(base));
    expect(years).toHaveLength(20);
    expect(years.reduce((a, y) => a + y.principal, 0)).toBeCloseTo(1_000_000, 4);
  });
});
