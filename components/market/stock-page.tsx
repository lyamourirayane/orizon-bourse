"use client";

import * as React from "react";
import Link from "next/link";
import { Donut } from "@/components/charts/donut";
import { LinesChart } from "@/components/charts/lines";
import { NewsList } from "@/components/news/news-list";
import { OrderGate } from "@/components/portfolio/account-gate";
import { OrderForm } from "@/components/portfolio/order-form";
import { EmptyState, Section, TEXT_LINK } from "@/components/layout/page";
import { QuotesNote } from "@/components/layout/session-line";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useSession } from "@/lib/client/use-now";
import { EMPTY, formatCompactMAD, formatDate, formatMAD, formatMultiple, formatNumber, formatPercent } from "@/lib/format";
import { comma, pick, t, tn } from "@/lib/i18n";
import { FUNDAMENTALS_DATE, MODE_LABELS, SECTOR_LABELS, isFloat, tvSymbol, tvUrl, type Company } from "@/lib/market/companies";
import { metricGroups, type Metric } from "@/lib/market/metrics";
import { sinceListing, ytdOf } from "@/lib/market/quotes";
import type { Side } from "@/lib/trading/engine";
import { useAuth } from "@/lib/stores/auth";
import { useMarket } from "@/lib/stores/market";
import { useWallets } from "@/lib/stores/wallet";
import { Change, FavouriteButton } from "./bits";
import { TradingViewWidget } from "./tradingview";

const show = (m: Metric): string => (m.kind === "money" ? formatMAD(m.value) : m.kind === "compact" ? formatCompactMAD(m.value) : m.kind === "multiple" ? formatMultiple(m.value) : formatPercent(m.value));

export function StockPage({ company }: { company: Company }) {
  const { quotes, history, status } = useMarket();
  const session = useSession();
  const wallets = useWallets((s) => s.wallets);
  const quote = quotes[company.code];
  const price = quote?.price ?? null;
  const year = Number((session?.date ?? "2026").slice(0, 4));
  const newcomer = company.listed?.date.startsWith(String(year)) ?? false;
  const groups = metricGroups(company.metrics, price);
  const held = wallets.filter((w) => w.state.holdings[company.code]);

  return (
    <>
      <p className="mb-6 text-base">
        <Link href="/bourse" className={TEXT_LINK}>
          {t("Retour à la cote")}
        </Link>
      </p>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl">{company.name}</h1>
          <p className="mt-2 text-base text-muted-foreground">
            <span className="font-mono text-sm">{company.code}</span>{comma()}{t(SECTOR_LABELS[company.sector])}
            {company.mode ? `${comma()}${t("cotation")} ${t(MODE_LABELS[company.mode]).toLowerCase()}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <FavouriteButton code={company.code} />
          <TradeDialog company={company} side="sell" />
          <TradeDialog company={company} side="buy" />
        </div>
      </header>

      <dl className="mt-8 grid grid-cols-2 gap-x-4 sm:gap-x-8 gap-y-6 lg:grid-cols-4">
        <Stat label={t("Cours")} value={price === null ? EMPTY : formatMAD(price)} />
        <Stat label={t("Variation du jour")} value={<Change value={quote?.change} />} />
        {newcomer ? (
          <Stat label={t("Depuis l'introduction")} value={<Change value={sinceListing(company.code, quote, year)} />} />
        ) : (
          <Stat label={t("Depuis janvier")} value={<Change value={ytdOf(company.code, quote, year)} />} />
        )}
        <Stat label={t("Capitalisation")} value={price && company.metrics.shares ? formatCompactMAD(price * company.metrics.shares) : EMPTY} />
      </dl>
      <QuotesNote className="mt-4" />
      {newcomer && company.listed ? (
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Introduite en bourse le {date} à {price} par action.", { date: formatDate(company.listed.date), price: formatMAD(company.listed.price) })}
        </p>
      ) : null}
      {held.map((w) => (
        <p key={w.id} className="mt-2 text-base">
          {t("Vous détenez {n} actions au coût moyen de {avg}.", { n: formatNumber(w.state.holdings[company.code].qty, { decimals: 0 }), avg: formatMAD(w.state.holdings[company.code].avg) })}{" "}
          <Link href={w.leagueId ? `/portefeuille?ligue=${w.leagueId}` : "/portefeuille"} className={TEXT_LINK}>
            {w.leagueName ?? t("Voir mon portefeuille")}
          </Link>
        </p>
      ))}

      <Section title={t("Évolution du cours")} note={t("Graphique fourni par TradingView, cours différés.")}>
        <TradingViewWidget
          name="advanced-chart"
          className="h-[26rem] rounded-2xl border"
          config={{ symbol: tvSymbol(company.code), interval: "D", range: "12M", timezone: "Africa/Casablanca", style: "2", autosize: true, hide_side_toolbar: true, allow_symbol_change: false, save_image: false, withdateranges: true }}
          fallback={<OwnChart recent={newcomer} points={history[company.code]} loading={status === "loading"} />}
        />
        <p className="mt-3 text-sm">
          <a href={tvUrl(company.code)} target="_blank" rel="noreferrer" className={TEXT_LINK}>
            {t("Ouvrir le graphique complet sur TradingView")}
          </a>
        </p>
      </Section>

      <Section title={t("L'activité de l'entreprise")}>
        <p className="max-w-3xl border-t pt-4 text-lg">{pick(company.about)}</p>
      </Section>

      <Section title={t("Les chiffres de la valeur")} note={company.listed ? t("Capitalisation calculée au cours affiché. Les autres indicateurs ne sont pas encore renseignés.") : t("Données par action et estimations au {date}. Seuls les indicateurs publiés sont affichés.", { date: formatDate(FUNDAMENTALS_DATE) })}>
        {groups.length === 0 ? (
          <EmptyState>{t("Aucun indicateur n'est publié pour cette société.")}</EmptyState>
        ) : (
          <div className="grid gap-x-12 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
            {groups.map((g) => (
              <div key={g.title} className="min-w-0">
                <h3 className="text-base font-semibold">{t(g.title)}</h3>
                <p className="text-sm text-muted-foreground">{t(g.note)}</p>
                <dl className="mt-3 divide-y border-y">
                  {g.metrics.map((m) => (
                    <div key={m.label} className="flex items-baseline justify-between gap-4 py-2">
                      <dt className="text-base text-muted-foreground">{t(m.label)}</dt>
                      <dd className="shrink-0 font-medium">{show(m)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section title={t("Qui détient le capital")}>
        {company.shareholders ? (
          <Donut
            className="border-t pt-6"
            slices={company.shareholders.map((h) => ({ label: isFloat(h.name) ? t("Flottant et divers") : h.name, value: h.pct }))}
            restLabel={t("Autres actionnaires")}
            center={((n: number) => ({ value: String(n), label: tn(n, "actionnaire nommé", "actionnaires nommés") }))(company.shareholders.filter((h) => !isFloat(h.name)).length)}
          />
        ) : (
          <EmptyState>{t("La répartition du capital de cette société n'est pas renseignée.")}</EmptyState>
        )}
      </Section>

      <Section title={t("Dans l'actualité")}>
        <NewsList keyword={`c:${company.code}`} limit={5} empty={t("Aucun article récent ne cite cette société.")} />
      </Section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-t pt-4">
      <dt className="caption text-muted-foreground">{label}</dt>
      <dd className="font-display mt-2 text-xl sm:text-2xl">{value}</dd>
    </div>
  );
}

function OwnChart({ points, loading, recent }: { recent: boolean; points: { date: string; close: number }[] | undefined; loading: boolean }) {
  if (!points || points.length < 3) return <EmptyState>{loading ? t("Chargement des cours.") : t("L'historique de cette valeur n'est pas disponible pour le moment.")}</EmptyState>;
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">{recent
          ? t("Le graphique TradingView n'a pas pu se charger. Voici les {n} cours connus depuis l'introduction.", { n: points.length })
          : t("Le graphique TradingView n'a pas pu se charger. Voici les {n} cours connus sur un an.", { n: points.length })}</p>
      <LinesChart
        dots
        data={points.map((p) => ({ x: Date.parse(p.date), close: p.close }))}
        series={[{ key: "close", label: t("Cours"), color: "var(--brand)" }]}
        formatX={(x) => formatDate(new Date(x))}
        formatY={(v) => formatNumber(v, { decimals: 0 })}
        formatValue={(v) => formatMAD(v)}
        summary={((v) => (recent ? t("Le cours est passé de {from} à {to} depuis l'introduction.", v) : t("Le cours est passé de {from} à {to} en un an.", v)))({ from: formatMAD(points[0].close), to: formatMAD(points[points.length - 1].close) })}
      />
    </>
  );
}

function TradeDialog({ company, side }: { company: Company; side: Side }) {
  const wallets = useWallets((s) => s.wallets);
  const main = wallets[0];
  // Le bouton reste actif sans compte : il explique alors comment en ouvrir un.
  const visitor = useAuth((s) => s.status === "signed-out" || s.status === "disabled");
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant={side === "buy" ? "default" : "outline"} disabled={!main && !visitor}>
          {side === "buy" ? t("Acheter") : t("Vendre")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{company.name}</DialogTitle>
          <DialogDescription>{visitor ? t("Les ordres fictifs passent par un portefeuille virtuel, rattaché à un compte.") : t("Ordre fictif, avec de l'argent virtuel.")}</DialogDescription>
        </DialogHeader>
        {visitor ? <OrderGate back={`/bourse/${company.code}`} /> : main ? <OrderForm wallets={wallets} walletId={main.id} code={company.code} side={side} /> : null}
      </DialogContent>
    </Dialog>
  );
}
