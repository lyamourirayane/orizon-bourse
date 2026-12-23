"use client";

import * as React from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Donut } from "@/components/charts/donut";
import { AXIS, ChartTooltip, GRID, Legend } from "@/components/charts/kit";
import { PageHeader, Section } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Kpi } from "@/components/ui/kpi";
import { NumberInput } from "@/components/ui/number-input";
import { Segmented } from "@/components/ui/segmented";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEFAULT_COMPOUND_PARAMS, growthSeries, simulateCompound, type GrowthPoint } from "@/lib/finance/compound";
import { summarizeLoan, yearlyBreakdown } from "@/lib/finance/loan";
import { formatCompactMAD, formatMAD, formatNumber, formatPercent } from "@/lib/format";
import { t, tn } from "@/lib/i18n";
import { DEFAULT_INFLATION, LOAN_VAT, RISK_PROFILES } from "@/lib/simulators";

export function SimulatorsPage() {
  return (
    <>
      <PageHeader title={t("Simulez un placement ou un crédit")} description={t("Changez un chiffre, le résultat se recalcule aussitôt. Rien n'est envoyé ni enregistré.")} />
      <Tabs defaultValue="invest">
        <TabsList>
          <TabsTrigger value="invest">{t("Placement")}</TabsTrigger>
          <TabsTrigger value="loan">{t("Crédit")}</TabsTrigger>
        </TabsList>
        <TabsContent value="invest" className="pt-8">
          <Investment />
        </TabsContent>
        <TabsContent value="loan" className="pt-8">
          <Loan />
        </TabsContent>
      </Tabs>
    </>
  );
}

/** Champ numérique relié à son libellé et à son erreur. */
export function Num({ id, label, value, onChange, min, max, suffix, integer, decimals, hint }: { id: string; label: string; value: number; onChange: (v: number) => void; min: number; max: number; suffix?: string; integer?: boolean; decimals?: number; hint?: string }) {
  const [error, setError] = React.useState<string | null>(null);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <NumberInput id={id} value={value} onValueChange={onChange} onErrorChange={setError} min={min} max={max} suffix={suffix} integer={integer} decimals={decimals ?? (integer ? 0 : 2)} aria-invalid={Boolean(error)} />
    </Field>
  );
}

function Investment() {
  const [initial, setInitial] = React.useState(10_000);
  const [monthly, setMonthly] = React.useState(1_000);
  const [years, setYears] = React.useState(15);
  const [rate, setRate] = React.useState<number>(RISK_PROFILES[1].rate);
  const [inflation, setInflation] = React.useState(DEFAULT_INFLATION);
  const params = { ...DEFAULT_COMPOUND_PARAMS, initialCapital: initial, contribution: monthly, years, annualRate: rate / 100, inflationRate: inflation / 100 };
  const result = simulateCompound(params);
  const data = growthSeries(params, result);
  const profile = RISK_PROFILES.find((p) => p.rate === rate)?.id ?? "";
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="flex h-fit flex-col gap-5 rounded-2xl border p-6">
        <Num id="inv-initial" label={t("Capital de départ")} value={initial} onChange={setInitial} min={0} max={100_000_000} suffix="MAD" decimals={0} />
        <Num id="inv-monthly" label={t("Versement mensuel")} value={monthly} onChange={setMonthly} min={0} max={1_000_000} suffix="MAD" decimals={0} />
        <Num id="inv-years" label={t("Durée, en années")} value={years} onChange={setYears} min={1} max={50} integer />
        <div className="flex flex-col gap-2">
          <span className="caption text-muted-foreground">{t("Profil de risque")}</span>
          <Segmented size="sm" value={profile as string} onValueChange={(v) => setRate(RISK_PROFILES.find((p) => p.id === v)!.rate)} label={t("Profil de risque")} options={RISK_PROFILES.map((p) => ({ value: p.id as string, label: p.label }))} />
        </div>
        <Num id="inv-rate" label={t("Rendement annuel moyen")} value={rate} onChange={setRate} min={0} max={30} suffix="%" hint={t("Une hypothèse, pas une promesse : une année réelle peut être très négative.")} />
        <Num id="inv-inflation" label={t("Inflation annuelle")} value={inflation} onChange={setInflation} min={0} max={20} suffix="%" />
      </div>
      <div className="min-w-0">
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
          <Kpi label="Capital final" value={formatMAD(result.finalNominal, { decimals: 0 })} hint={tn(years, "après {n} an", "après {n} ans")} />
          <Kpi label="Intérêts gagnés" value={formatMAD(result.totalInterest, { decimals: 0 })} hint={t("pour {amount} versés", { amount: formatMAD(result.totalContributed, { decimals: 0 }) })} />
          <Kpi label="En dirhams d'aujourd'hui" value={formatMAD(result.finalReal, { decimals: 0 })} hint={t("inflation retirée")} />
        </div>
        <div className="mt-10">
          <GrowthChart data={data} />
        </div>
        <p className="mt-6 text-sm text-muted-foreground">{t("Le rendement est supposé constant, sans frais ni impôt. Un placement réel varie chaque année et peut perdre de la valeur.")}</p>
      </div>
    </div>
  );
}

function GrowthChart({ data }: { data: GrowthPoint[] }) {
  const last = data[data.length - 1];
  return (
    <figure className="min-w-0">
      <Legend
        className="mb-4"
        items={[
          { label: t("Versements"), color: "var(--chart-neutral)" },
          { label: t("Intérêts"), color: "var(--brand)" },
          { label: t("Pouvoir d'achat"), color: "var(--foreground)", line: true, dashed: true },
        ]}
      />
      <div dir="ltr" className="h-80 overflow-x-clip" role="img" aria-label={t("Capital de {nominal} à la fin, soit {real} en pouvoir d'achat d'aujourd'hui.", { nominal: formatMAD(last.nominal, { decimals: 0 }), real: formatMAD(last.real, { decimals: 0 }) })}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 320 }}>
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="year" {...AXIS} tickMargin={8} minTickGap={24} tickFormatter={(y: number) => tn(y, "{n} an", "{n} ans")} />
            <YAxis {...AXIS} width={64} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} />
            <Tooltip
              isAnimationActive={false}
              cursor={{ stroke: "var(--input)" }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as GrowthPoint | undefined) : undefined;
                return p ? (
                  <ChartTooltip
                    title={p.year === 0 ? t("Aujourd'hui") : tn(p.year, "après {n} an", "après {n} ans")}
                    rows={[
                      { label: t("Capital"), value: formatMAD(p.nominal, { decimals: 0 }) },
                      { label: t("Versements"), value: formatMAD(p.contributed, { decimals: 0 }), color: "var(--chart-neutral)" },
                      { label: t("Intérêts"), value: formatMAD(p.interest, { decimals: 0 }), color: "var(--brand)" },
                      { label: t("Pouvoir d'achat"), value: formatMAD(p.real, { decimals: 0 }), color: "var(--foreground)", line: true, dashed: true },
                    ]}
                  />
                ) : null;
              }}
            />
            <Area dataKey="contributed" stackId="c" type="linear" stroke="var(--chart-neutral)" fill="var(--chart-neutral)" fillOpacity={0.35} isAnimationActive={false} />
            <Area dataKey="interest" stackId="c" type="linear" stroke="var(--brand)" fill="var(--brand)" fillOpacity={0.22} isAnimationActive={false} />
            <Line dataKey="real" type="linear" stroke="var(--foreground)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

function Loan() {
  const [principal, setPrincipal] = React.useState(600_000);
  const [years, setYears] = React.useState(20);
  const [rate, setRate] = React.useState(4.5);
  const [insurance, setInsurance] = React.useState(0.35);
  const [fees, setFees] = React.useState(3_000);
  const [all, setAll] = React.useState(false);
  const s = summarizeLoan({ principal, months: years * 12, annualRate: rate / 100, fees, insuranceRate: insurance / 100, insuranceBase: "initial", vatRate: LOAN_VAT, deferralMonths: 0, deferralType: "partial" });
  const table = yearlyBreakdown(s.rows);
  const money = (v: number) => formatMAD(v, { decimals: 0 });
  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="flex h-fit flex-col gap-5 rounded-2xl border p-6">
        <Num id="loan-principal" label={t("Montant emprunté")} value={principal} onChange={setPrincipal} min={10_000} max={50_000_000} suffix="MAD" decimals={0} />
        <Num id="loan-years" label={t("Durée, en années")} value={years} onChange={setYears} min={1} max={30} integer />
        <Num id="loan-rate" label={t("Taux annuel hors taxe")} value={rate} onChange={setRate} min={0} max={20} suffix="%" />
        <Num id="loan-insurance" label={t("Assurance, par an")} value={insurance} onChange={setInsurance} min={0} max={5} suffix="%" hint={t("Calculée sur le capital emprunté.")} />
        <Num id="loan-fees" label={t("Frais de dossier")} value={fees} onChange={setFees} min={0} max={Math.min(500_000, principal / 2)} suffix="MAD" decimals={0} />
      </div>
      <div className="min-w-0">
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
          <Kpi label="Première mensualité" value={money(s.firstTotalPayment)} hint={t("assurance et TVA comprises")} />
          <Kpi label="Coût du crédit" value={money(s.totalCost)} hint={t("en plus du capital")} />
          <Kpi label="Taux effectif global" value={Number.isFinite(s.taeg) ? formatPercent(s.taeg) : "—"} hint={t("tous frais compris")} />
        </div>
        <Donut
          className="mt-10 border-t pt-8"
          restLabel={t("Autres")}
          center={{ value: formatCompactMAD(s.totalPaid), label: t("au total") }}
          slices={[
            { label: t("Capital"), value: principal, display: money(principal) },
            { label: t("Intérêts"), value: s.totalInterest, display: money(s.totalInterest) },
            { label: t("TVA de 10 % sur les intérêts"), value: s.totalVat, display: money(s.totalVat) },
            { label: t("Assurance"), value: s.totalInsurance, display: money(s.totalInsurance) },
            { label: t("Frais de dossier"), value: s.fees, display: money(s.fees) },
          ]}
        />
        <Section title={t("Année par année")} className="mt-12">
          <table className="w-full text-base">
            <thead>
              <tr className="border-y text-sm text-muted-foreground">
                <th scope="col" className="py-2 text-start font-medium">{t("Année")}</th>
                <th scope="col" className="py-2 ps-4 text-end font-medium">{t("Capital")}</th>
                <th scope="col" className="py-2 ps-4 text-end font-medium">{t("Intérêts")}</th>
                <th scope="col" className="hidden py-2 ps-4 text-end font-medium sm:table-cell">{t("TVA")}</th>
                <th scope="col" className="py-2 ps-4 text-end font-medium">{t("Restant dû")}</th>
              </tr>
            </thead>
            <tbody>
              {(all ? table : table.slice(0, 5)).map((y) => (
                <tr key={y.year} className="border-b">
                  <th scope="row" className="py-2 text-start font-normal">{y.year}</th>
                  <td className="py-2 ps-4 text-end">{formatNumber(y.principal, { decimals: 0 })}</td>
                  <td className="py-2 ps-4 text-end">{formatNumber(y.interest, { decimals: 0 })}</td>
                  <td className="hidden py-2 ps-4 text-end sm:table-cell">{formatNumber(y.vat, { decimals: 0 })}</td>
                  <td className="py-2 ps-4 text-end">{formatNumber(y.remaining, { decimals: 0 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {table.length > 5 ? (
            <Button variant="outline" className="mt-4" onClick={() => setAll((v) => !v)}>
              {all ? t("Réduire le tableau") : t("Afficher les {n} années", { n: table.length })}
            </Button>
          ) : null}
        </Section>
        <p className="mt-6 text-sm text-muted-foreground">{t("Mensualités constantes hors taxe. La TVA suit les intérêts : la mensualité baisse donc légèrement avec le temps. Votre banque peut appliquer d'autres conditions.")}</p>
      </div>
    </div>
  );
}
