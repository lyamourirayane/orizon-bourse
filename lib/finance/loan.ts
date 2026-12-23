/**
 * Crédit amortissable — fonctions pures, testées (tests/loan.test.ts).
 *
 * Conventions (crédit bancaire marocain) :
 * - Taux périodique PROPORTIONNEL : t = taux nominal annuel / 12 (convention bancaire),
 *   à la différence du simulateur d'investissement (actuariel).
 * - Mensualité constante hors assurance et hors TVA : M = C · t / (1 − (1 + t)^−n) ; M = C / n si t = 0.
 * - TVA sur les intérêts (10 % au Maroc) : ajoutée aux intérêts de CHAQUE échéance.
 *   La mensualité totale est donc légèrement dégressive (la TVA suit les intérêts).
 *   NB : certaines banques intègrent la TVA dans un « taux TTC » pour afficher une mensualité
 *   constante ; l'écart sur le coût total reste faible.
 * - Assurance emprunteur : taux annuel, mensualisé (/12), sur le capital initial (prime constante)
 *   ou sur le capital restant dû en début de période (prime dégressive).
 * - Différé (inclus dans la durée totale) :
 *     partiel : on ne paie que les intérêts (+ TVA + assurance), le capital ne bouge pas ;
 *     total   : rien n'est payé hors assurance, les intérêts sont capitalisés (la TVA porte
 *               ensuite sur les intérêts réellement payés).
 * - TAEG : taux actuariel annuel qui égalise le montant réellement reçu (capital − frais de dossier)
 *   et la valeur actuelle de toutes les échéances payées (intérêts, TVA, assurance compris).
 *   Résolution numérique : Newton-Raphson, repli sur la bissection.
 */

export type InsuranceBase = "initial" | "remaining";
export type DeferralType = "partial" | "total";
export type EarlyRepaymentMode = "reduce-duration" | "reduce-payment";

export interface LoanParams {
  /** Montant emprunté (MAD). */
  principal: number;
  /** Durée totale en mois, différé inclus. */
  months: number;
  /** Taux nominal annuel (ratio). */
  annualRate: number;
  /** Frais de dossier (MAD), payés au déblocage. */
  fees: number;
  /** Taux annuel d'assurance (ratio). */
  insuranceRate: number;
  insuranceBase: InsuranceBase;
  /** TVA sur intérêts (ratio, 0 si désactivée). */
  vatRate: number;
  deferralMonths: number;
  deferralType: DeferralType;
}

export interface EarlyRepayment {
  /** Remboursement effectué juste après l'échéance n° `afterMonth`. */
  afterMonth: number;
  amount: number;
  mode: EarlyRepaymentMode;
}

export interface ScheduleRow {
  n: number;
  phase: "deferral" | "amortization";
  /** Capital remboursé dans l'échéance. */
  principal: number;
  interest: number;
  vat: number;
  insurance: number;
  /** Échéance totale payée : capital + intérêts payés + TVA + assurance. */
  payment: number;
  /** Intérêts capitalisés (différé total). */
  capitalized: number;
  /** Remboursement anticipé effectué après cette échéance. */
  prepayment: number;
  /** Capital restant dû après l'échéance (et l'éventuel remboursement anticipé). */
  remaining: number;
}

export interface LoanSummary {
  rows: ScheduleRow[];
  /** Mensualité constante hors assurance et hors TVA (phase d'amortissement). */
  installment: number;
  /** Première échéance d'amortissement, assurance et TVA comprises (la plus élevée). */
  firstTotalPayment: number;
  totalInterest: number;
  totalVat: number;
  totalInsurance: number;
  fees: number;
  /** Intérêts + TVA + assurance + frais. */
  totalCost: number;
  /** Tout ce qui est payé : échéances + remboursements anticipés + frais. */
  totalPaid: number;
  /** Durée effective (mois), plus courte en cas de remboursement anticipé « durée ». */
  effectiveMonths: number;
  taeg: number;
  taegMeta: IrrResult;
}

/** Mensualité constante. Gère le taux nul. */
export function monthlyPayment(principal: number, annualRate: number, months: number): number {
  if (months <= 0) return 0;
  const t = annualRate / 12;
  if (t === 0) return principal / months;
  return (principal * t) / (1 - Math.pow(1 + t, -months));
}

const EPS = 1e-9;

export function buildSchedule(params: LoanParams, early?: EarlyRepayment): ScheduleRow[] {
  const t = params.annualRate / 12;
  const deferral = Math.min(Math.max(0, Math.floor(params.deferralMonths)), params.months - 1);
  const insuranceMonthly = params.insuranceRate / 12;
  const rows: ScheduleRow[] = [];
  let remaining = params.principal;

  const insuranceFor = (balance: number) =>
    (params.insuranceBase === "initial" ? params.principal : balance) * insuranceMonthly;

  // Phase de différé
  for (let n = 1; n <= deferral; n++) {
    const interest = remaining * t;
    const insurance = insuranceFor(remaining);
    if (params.deferralType === "partial") {
      const vat = interest * params.vatRate;
      rows.push({ n, phase: "deferral", principal: 0, interest, vat, insurance, payment: interest + vat + insurance, capitalized: 0, prepayment: 0, remaining });
    } else {
      remaining += interest;
      rows.push({ n, phase: "deferral", principal: 0, interest: 0, vat: 0, insurance, payment: insurance, capitalized: interest, prepayment: 0, remaining });
    }
  }

  // Phase d'amortissement
  let monthsLeft = params.months - deferral;
  let installment = monthlyPayment(remaining, params.annualRate, monthsLeft);
  let n = deferral;
  while (remaining > EPS && monthsLeft > 0) {
    n += 1;
    const interest = remaining * t;
    const insurance = insuranceFor(remaining);
    // Dernière échéance (ou capital inférieur à l'amortissement prévu) : solde exact.
    let principal = Math.min(installment - interest, remaining);
    if (monthsLeft === 1) principal = remaining;
    const vat = interest * params.vatRate;
    remaining = Math.max(0, remaining - principal);
    monthsLeft -= 1;

    let prepayment = 0;
    if (early && early.afterMonth === n && remaining > EPS && early.amount > 0) {
      prepayment = Math.min(early.amount, remaining);
      remaining -= prepayment;
      if (early.mode === "reduce-payment") {
        installment = monthlyPayment(remaining, params.annualRate, monthsLeft);
      } else if (remaining > EPS) {
        // Même mensualité, durée raccourcie : le capital s'épuise plus tôt (dernière échéance réduite).
        monthsLeft = remainingMonthsFor(remaining, installment, t);
      }
    }

    rows.push({
      n, phase: "amortization", principal, interest, vat, insurance,
      payment: principal + interest + vat + insurance, capitalized: 0, prepayment, remaining: remaining < EPS ? 0 : remaining,
    });
  }
  return rows;
}

/** Nombre d'échéances (arrondi au supérieur) pour solder `balance` avec une mensualité `payment`. */
function remainingMonthsFor(balance: number, payment: number, t: number): number {
  if (t === 0) return Math.ceil(balance / payment - 1e-9);
  const x = 1 - (balance * t) / payment;
  if (x <= 0) return Number.POSITIVE_INFINITY;
  return Math.ceil(-Math.log(x) / Math.log(1 + t) - 1e-9);
}

/* ------------------------------------------------------------------ */
/* TAEG                                                                */
/* ------------------------------------------------------------------ */

export interface IrrResult {
  /** Taux mensuel trouvé. */
  monthlyRate: number;
  method: "newton" | "bisection" | "none";
  iterations: number;
  converged: boolean;
}

/**
 * Taux périodique r tel que Σ flows[k] / (1 + r)^(k+1) = amountReceived (flows payés en fin de mois).
 * Newton-Raphson depuis `guess` ; si divergence, dérivée nulle ou sortie du domaine, bissection sur
 * [−0,99 ; 1] (la VAN est strictement décroissante en r quand tous les flux sont positifs).
 */
export function solvePeriodicRate(amountReceived: number, flows: number[], guess = 0.005): IrrResult {
  const npv = (r: number) => flows.reduce((acc, cf, k) => acc + cf / Math.pow(1 + r, k + 1), 0) - amountReceived;
  const dnpv = (r: number) => flows.reduce((acc, cf, k) => acc - ((k + 1) * cf) / Math.pow(1 + r, k + 2), 0);
  if (flows.length === 0 || amountReceived <= 0) return { monthlyRate: 0, method: "none", iterations: 0, converged: false };

  const TOL = 1e-12;
  let r = guess;
  for (let i = 1; i <= 50; i++) {
    const f = npv(r);
    const d = dnpv(r);
    if (!Number.isFinite(f) || !Number.isFinite(d) || d === 0) break;
    const next = r - f / d;
    if (!Number.isFinite(next) || next <= -0.99) break;
    if (Math.abs(next - r) < TOL) return { monthlyRate: next, method: "newton", iterations: i, converged: true };
    r = next;
  }

  let lo = -0.99;
  let hi = 1;
  if (npv(lo) * npv(hi) > 0) return { monthlyRate: Number.NaN, method: "bisection", iterations: 0, converged: false };
  let i = 0;
  while (hi - lo > TOL && i < 200) {
    i += 1;
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return { monthlyRate: (lo + hi) / 2, method: "bisection", iterations: i, converged: true };
}

/** Taux actuariel annuel à partir du taux mensuel : (1 + r)^12 − 1. */
export function annualizeMonthly(monthlyRate: number): number {
  return Math.pow(1 + monthlyRate, 12) - 1;
}

/* ------------------------------------------------------------------ */
/* Synthèse                                                            */
/* ------------------------------------------------------------------ */

export function summarizeLoan(params: LoanParams, early?: EarlyRepayment): LoanSummary {
  const rows = buildSchedule(params, early);
  const sum = (key: keyof ScheduleRow) => rows.reduce((acc, r) => acc + (r[key] as number), 0);
  const totalInterest = sum("interest");
  const totalVat = sum("vat");
  const totalInsurance = sum("insurance");
  const firstAmort = rows.find((r) => r.phase === "amortization");
  const deferral = rows.filter((r) => r.phase === "deferral").length;
  const capitalAfterDeferral = deferral > 0 ? rows[deferral - 1].remaining : params.principal;

  const flows = rows.map((r) => r.payment + r.prepayment);
  const irr = solvePeriodicRate(params.principal - params.fees, flows, params.annualRate / 12 || 0.005);

  return {
    rows,
    installment: monthlyPayment(capitalAfterDeferral, params.annualRate, params.months - deferral),
    firstTotalPayment: firstAmort?.payment ?? 0,
    totalInterest,
    totalVat,
    totalInsurance,
    fees: params.fees,
    totalCost: totalInterest + totalVat + totalInsurance + params.fees,
    totalPaid: flows.reduce((a, b) => a + b, 0) + params.fees,
    effectiveMonths: rows.length,
    taeg: irr.converged ? annualizeMonthly(irr.monthlyRate) : Number.NaN,
    taegMeta: irr,
  };
}

export interface EarlyRepaymentImpact {
  interestSaved: number;
  /** Économie totale : intérêts + TVA + assurance. */
  costSaved: number;
  monthsSaved: number;
  /** Nouvelle mensualité hors assurance/TVA après le remboursement (mode « mensualité »). */
  newInstallment: number;
}

export function earlyRepaymentImpact(params: LoanParams, early: EarlyRepayment): EarlyRepaymentImpact {
  const base = summarizeLoan(params);
  const next = summarizeLoan(params, early);
  const row = next.rows.find((r) => r.n === early.afterMonth + 1 && r.phase === "amortization");
  return {
    interestSaved: base.totalInterest - next.totalInterest,
    costSaved: base.totalInterest + base.totalVat + base.totalInsurance - (next.totalInterest + next.totalVat + next.totalInsurance),
    monthsSaved: base.effectiveMonths - next.effectiveMonths,
    newInstallment: row ? row.principal + row.interest : 0,
  };
}

/** Taux d'endettement = charges mensuelles de crédit / revenu net mensuel. */
export function debtRatio(monthlyCharge: number, monthlyIncome: number): number | null {
  return monthlyIncome > 0 ? monthlyCharge / monthlyIncome : null;
}

export const DEBT_RATIO_LIMIT = 0.4;

/** Regroupe l'échéancier par année (graphes de longue durée). */
export function yearlyBreakdown(rows: ScheduleRow[]) {
  const years: { year: number; principal: number; interest: number; vat: number; insurance: number; remaining: number }[] = [];
  for (const r of rows) {
    const year = Math.ceil(r.n / 12);
    let y = years[year - 1];
    if (!y) {
      y = { year, principal: 0, interest: 0, vat: 0, insurance: 0, remaining: r.remaining };
      years[year - 1] = y;
    }
    y.principal += r.principal + r.prepayment;
    y.interest += r.interest;
    y.vat += r.vat;
    y.insurance += r.insurance;
    y.remaining = r.remaining;
  }
  return years;
}
