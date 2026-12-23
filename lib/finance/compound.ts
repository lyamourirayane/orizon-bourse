/**
 * Intérêts composés + inflation — fonctions pures, testées (tests/compound.test.ts).
 *
 * Tous les taux sont des RATIOS annuels (0.05 = 5 %), jamais des pourcentages.
 *
 * Simulation itérative MOIS PAR MOIS (et pas seulement la formule fermée), pour gérer :
 *   - l'augmentation annuelle des versements,
 *   - les versements mensuels ou annuels, en début ou en fin de période,
 *   - la capitalisation mensuelle ou annuelle.
 *
 * ── Convention de taux (capitalisation mensuelle) ────────────────────────────────
 *   "actuarial" (défaut) : taux mensuel = (1 + r)^(1/12) − 1.
 *       Taux équivalent : 12 mois capitalisés donnent EXACTEMENT r sur l'année.
 *       C'est la bonne lecture d'un rendement annuel moyen (MASI, S&P 500, OPCVM…).
 *   "proportional" : taux mensuel = r / 12.
 *       Convention bancaire ; le rendement effectif annuel est (1 + r/12)^12 − 1 > r.
 *       Avec r = 10 % : 10,47 % effectifs, soit +4,7 % de capital final sur 10 ans.
 *       Gonfle donc mécaniquement la projection : à n'utiliser qu'en connaissance de cause.
 *
 * ── Capitalisation annuelle ──────────────────────────────────────────────────────
 *   Les intérêts courent chaque mois au prorata (r/12, intérêts simples) et ne sont
 *   ajoutés au capital qu'en fin d'année. Un capital placé un an entier rapporte
 *   exactement r. La convention de taux est alors sans objet.
 */

export type ContributionFrequency = "monthly" | "annual";
export type ContributionTiming = "start" | "end";
export type CompoundingFrequency = "monthly" | "annual";
export type RateConvention = "actuarial" | "proportional";

export interface CompoundParams {
  /** Capital de départ (MAD). */
  initialCapital: number;
  /** Montant d'un versement (MAD), à la fréquence choisie. */
  contribution: number;
  contributionFrequency: ContributionFrequency;
  /** Versement en début ou en fin de période (mois ou année selon la fréquence). */
  timing: ContributionTiming;
  /** Durée en années entières. */
  years: number;
  /** Taux d'intérêt annuel moyen (ratio). */
  annualRate: number;
  /** Augmentation annuelle des versements (ratio, ex. 0.03 = +3 %/an). */
  contributionGrowth: number;
  compounding: CompoundingFrequency;
  rateConvention: RateConvention;
  /** Inflation annuelle (ratio). */
  inflationRate: number;
}

export const DEFAULT_COMPOUND_PARAMS: CompoundParams = {
  initialCapital: 0,
  contribution: 1000,
  contributionFrequency: "monthly",
  timing: "end",
  years: 20,
  annualRate: 0.07,
  contributionGrowth: 0,
  compounding: "monthly",
  rateConvention: "actuarial",
  inflationRate: 0.02,
};

export interface YearRow {
  year: number;
  /** Versements de l'année (hors capital initial). */
  contributedInYear: number;
  /** Capital initial + versements cumulés. */
  contributedCumulative: number;
  interestInYear: number;
  interestCumulative: number;
  /** Capital en fin d'année, en MAD courants. */
  nominal: number;
  /** Capital en fin d'année, en MAD d'aujourd'hui (pouvoir d'achat). */
  real: number;
}

export interface CompoundResult {
  rows: YearRow[];
  finalNominal: number;
  finalReal: number;
  /** Capital initial + tous les versements. */
  totalContributed: number;
  totalInterest: number;
  /** Part des intérêts dans le capital final (0..1). */
  interestShare: number;
  /** Taux réel de Fisher : (1 + r) / (1 + i) − 1. */
  realRate: number;
  /** Perte de pouvoir d'achat due à l'inflation : nominal − réel. */
  inflationLoss: number;
}

/** Taux mensuel selon la convention. */
export function monthlyRate(annualRate: number, convention: RateConvention): number {
  return convention === "actuarial" ? Math.pow(1 + annualRate, 1 / 12) - 1 : annualRate / 12;
}

/** Taux réel de Fisher (exact, pas l'approximation r − i). */
export function fisherRealRate(nominalRate: number, inflationRate: number): number {
  return (1 + nominalRate) / (1 + inflationRate) - 1;
}

/** Valeur d'aujourd'hui d'un montant futur dans `years` ans : V / (1 + i)^t. */
export function realValue(nominal: number, inflationRate: number, years: number): number {
  return nominal / Math.pow(1 + inflationRate, years);
}

/** Montant d'un versement pour l'année `year` (1-indexée), augmentation annuelle composée. */
export function contributionForYear(params: Pick<CompoundParams, "contribution" | "contributionGrowth">, year: number): number {
  return params.contribution * Math.pow(1 + params.contributionGrowth, year - 1);
}

export function simulateCompound(params: CompoundParams): CompoundResult {
  const { years, annualRate, inflationRate, compounding } = params;
  const m = monthlyRate(annualRate, params.rateConvention);
  const simpleMonthly = annualRate / 12;

  let balance = params.initialCapital;
  let contributedCumulative = params.initialCapital;
  let interestCumulative = 0;
  const rows: YearRow[] = [];

  for (let year = 1; year <= years; year++) {
    const amount = contributionForYear(params, year);
    let contributedInYear = 0;
    let interestInYear = 0;
    let pending = 0; // intérêts courus non capitalisés (capitalisation annuelle)

    for (let month = 1; month <= 12; month++) {
      const depositNow =
        params.contributionFrequency === "monthly" ? true : params.timing === "start" ? month === 1 : month === 12;

      if (depositNow && params.timing === "start") {
        balance += amount;
        contributedInYear += amount;
      }

      if (compounding === "monthly") {
        const interest = balance * m;
        balance += interest;
        interestInYear += interest;
      } else {
        pending += balance * simpleMonthly;
      }

      if (depositNow && params.timing === "end") {
        balance += amount;
        contributedInYear += amount;
      }
    }

    if (compounding === "annual") {
      balance += pending;
      interestInYear += pending;
    }

    contributedCumulative += contributedInYear;
    interestCumulative += interestInYear;
    rows.push({
      year,
      contributedInYear,
      contributedCumulative,
      interestInYear,
      interestCumulative,
      nominal: balance,
      real: realValue(balance, inflationRate, year),
    });
  }

  const finalNominal = balance;
  const finalReal = realValue(finalNominal, inflationRate, years);
  const totalInterest = finalNominal - contributedCumulative;
  return {
    rows,
    finalNominal,
    finalReal,
    totalContributed: contributedCumulative,
    totalInterest,
    interestShare: finalNominal > 0 ? totalInterest / finalNominal : 0,
    realRate: fisherRealRate(annualRate, inflationRate),
    inflationLoss: finalNominal - finalReal,
  };
}

/* ------------------------------------------------------------------ */
/* Séries pour les graphes                                             */
/* ------------------------------------------------------------------ */

export interface GrowthPoint {
  year: number;
  contributed: number;
  interest: number;
  nominal: number;
  real: number;
}

/** Série annuelle avec le point de départ (année 0) pour les graphes. */
export function growthSeries(params: CompoundParams, result: CompoundResult = simulateCompound(params)): GrowthPoint[] {
  return [
    { year: 0, contributed: params.initialCapital, interest: 0, nominal: params.initialCapital, real: params.initialCapital },
    ...result.rows.map((r) => ({
      year: r.year,
      contributed: r.contributedCumulative,
      interest: r.interestCumulative,
      nominal: r.nominal,
      real: r.real,
    })),
  ];
}

export interface ComparisonPoint {
  year: number;
  /** Une clé par scénario (id → capital nominal). */
  [scenario: string]: number;
}

/**
 * Même plan de versements, taux différents : capital nominal année par année pour chaque scénario.
 */
export function compareRates(params: CompoundParams, scenarios: { id: string; rate: number }[]): ComparisonPoint[] {
  const runs = scenarios.map((s) => ({ id: s.id, rows: simulateCompound({ ...params, annualRate: s.rate }).rows }));
  return Array.from({ length: params.years + 1 }, (_, year) => {
    const point: ComparisonPoint = { year };
    for (const run of runs) point[run.id] = year === 0 ? params.initialCapital : run.rows[year - 1].nominal;
    return point;
  });
}
