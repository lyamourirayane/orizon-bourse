"use client";

import * as React from "react";
import { LinesChart } from "@/components/charts/lines";
import { TradingViewWidget } from "@/components/market/tradingview";
import { EmptyState, PageHeader, Section, TEXT_LINK } from "@/components/layout/page";
import { useResource } from "@/lib/client/use-resource";
import { formatDate, formatPercent } from "@/lib/format";
import { t } from "@/lib/i18n";
import { POLICY_RATE_CHECKED, type MacroId, type MacroPoint, type MacroSeries } from "@/lib/macro";

const INDICATORS: { id: MacroId; title: string; note: string }[] = [
  { id: "policy", title: "Taux directeur de Bank Al-Maghrib", note: "Le taux auquel les banques se refinancent. Quand il baisse, le crédit coûte moins cher et les actions deviennent plus attirantes face aux obligations." },
  { id: "inflation", title: "Inflation", note: "Hausse moyenne des prix à la consommation sur l'année. Elle réduit le pouvoir d'achat de l'épargne." },
  { id: "growth", title: "Croissance du PIB", note: "Variation de la richesse produite dans l'année, inflation retirée. Une bonne saison agricole peut la porter à elle seule." },
  { id: "unemployment", title: "Taux de chômage", note: "Part de la population active sans emploi, selon l'estimation de l'Organisation internationale du travail." },
  { id: "employment", title: "Taux d'emploi", note: "Part des personnes de 15 ans et plus qui ont un emploi." },
];
const WORLD: { symbol: string; name: string }[] = [
  { symbol: "OANDA:XAUUSD", name: "Or" },
  { symbol: "OANDA:XAGUSD", name: "Argent" },
  { symbol: "TVC:USOIL", name: "Pétrole WTI" },
  { symbol: "OANDA:NATGASUSD", name: "Gaz naturel" },
  { symbol: "BINANCE:BTCUSD", name: "Bitcoin" },
];

/** « 2024 » → 2024 ; « 2024-07 » → 2024,5. */
const position = (period: string): number => Number(period.slice(0, 4)) + (period.length > 4 ? (Number(period.slice(5, 7)) - 1) / 12 : 0);
const pct = (v: number, decimals = 1) => formatPercent(v / 100, { decimals });
const monthly = (p: string) => (p.length > 4 ? formatDate(`${p}-01`).replace(/^\d+\s|\s1,/, "") : p);

export function MacroPage() {
  const { data, loading, reload } = useResource<MacroSeries>("/api/macro");
  return (
    <>
      <PageHeader title={t("L'économie marocaine derrière les cours")} description={t("Cinq indicateurs qui pèsent sur les résultats des sociétés cotées, et cinq prix mondiaux que le Maroc subit ou exporte.")} />
      {!data ? (
        loading ? (
          <EmptyState className="min-h-96">{t("Chargement des indicateurs.")}</EmptyState>
        ) : (
          <EmptyState action={t("Réessayer")} onAction={reload}>
            {t("Les indicateurs n'ont pas pu être chargés.")}
          </EmptyState>
        )
      ) : (
        INDICATORS.map((i) => <Indicator key={i.id} {...i} points={data[i.id]} onRetry={reload} />)
      )}
      <Section title={t("Les marchés mondiaux")} note={t("Cours sur douze mois, en dollars, fournis par TradingView.")}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORLD.map((w) => (
            <li key={w.symbol} className="min-w-0 rounded-2xl border p-4">
              <h3 className="text-base font-semibold">{t(w.name)}</h3>
              <TradingViewWidget
                name="mini-symbol-overview"
                className="mt-2 h-48"
                config={{ symbol: w.symbol, width: "100%", height: "100%", dateRange: "12M", isTransparent: true, autosize: true }}
                fallback={
                  <p className="mt-2 text-base text-muted-foreground">
                    {t("Le graphique n'a pas pu se charger.")}{" "}
                    <a className={TEXT_LINK} href={`https://www.tradingview.com/symbols/${w.symbol.replace(":", "-")}/`} target="_blank" rel="noreferrer">
                      {t("Le voir sur TradingView")}
                    </a>
                  </p>
                }
              />
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function Indicator({ id, title, note, points, onRetry }: { id: MacroId; title: string; note: string; points: MacroPoint[]; onRetry: () => void }) {
  const last = points[points.length - 1];
  const policy = id === "policy";
  return (
    <section className="mt-12 grid gap-x-12 gap-y-6 border-t pt-8 first:mt-0 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{t(title)}</h2>
        {last ? (
          <p className="font-display mt-3 text-4xl">
            {pct(last.value, policy ? 2 : 1)}
            <span className="ms-3 text-base font-normal tracking-normal text-muted-foreground">{policy ? t("au {date}", { date: formatDate(POLICY_RATE_CHECKED) }) : t("en {year}", { year: last.period })}</span>
          </p>
        ) : null}
        <p className="mt-3 text-base text-muted-foreground">{t(note)}</p>
        <p className="mt-3 text-sm text-muted-foreground">{policy ? t("Source : communiqués de Bank Al-Maghrib, relevés à la main.") : t("Source : Banque mondiale, série annuelle.")}</p>
      </div>
      {points.length < 2 ? (
        <EmptyState action={t("Réessayer")} onAction={onRetry} className="border-t-0 pt-0">
          {t("La Banque mondiale n'a pas répondu pour cette série.")}
        </EmptyState>
      ) : (
        <LinesChart
          height="h-64"
          step={policy}
          xTicks={policy ? [2014, 2017, 2020, 2023, 2026] : undefined}
          yTicks={policy ? [1, 2, 3, 4] : undefined}
          data={points.map((p) => ({ x: position(p.period), value: p.value }))}
          series={[{ key: "value", label: t(title), color: "var(--brand)" }]}
          formatX={(x) => (policy ? (monthly(points.find((p) => Math.abs(position(p.period) - x) < 1e-6)?.period ?? String(Math.floor(x))) ?? "") : String(Math.round(x)))}
          formatY={(v) => pct(v)}
          formatValue={(v) => pct(v, 2)}
          summary={t("{title} : {from} en {start}, {to} en {end}.", { title: t(title), from: pct(points[0].value), start: points[0].period.slice(0, 4), to: pct(last.value), end: last.period.slice(0, 4) })}
        />
      )}
    </section>
  );
}
