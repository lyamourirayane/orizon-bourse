"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Donut } from "@/components/charts/donut";
import { LinesChart } from "@/components/charts/lines";
import { Choice } from "@/components/market/market-page";
import { Change, toneOf } from "@/components/market/bits";
import { EmptyState, PageHeader, Section, TEXT_LINK } from "@/components/layout/page";
import { QuotesNote } from "@/components/layout/session-line";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Kpi, type KpiTone } from "@/components/ui/kpi";
import { errorText } from "@/lib/client/api";
import { useNow } from "@/lib/client/use-now";
import { EMPTY, formatDate, formatDateTime, formatMAD, formatNumber, formatPercent } from "@/lib/format";
import { comma, t, tn } from "@/lib/i18n";
import { SECTOR_LABELS, companyName, companyOf } from "@/lib/market/companies";
import { performanceSeries, valuate, weights, type Order } from "@/lib/trading/engine";
import { useAuth } from "@/lib/stores/auth";
import { useMarket } from "@/lib/stores/market";
import { cancelOrder, dismissRejected, loadWallets, resetWallet, useWallets, type Wallet } from "@/lib/stores/wallet";
import { cn } from "@/lib/utils";
import { OrderForm } from "./order-form";

const tone = (v: number): KpiTone => (Math.abs(v) < 0.005 ? "neutral" : v > 0 ? "positive" : "negative");
const units = (n: number) => formatNumber(n, { decimals: 0 });

export function PortfolioPage() {
  const router = useRouter();
  const league = useSearchParams().get("ligue");
  const { wallets, error, mode } = useWallets();
  const signedOut = useAuth((s) => s.status === "signed-out");
  const wallet = wallets.find((w) => (league ? w.leagueId === league : w.leagueId === null)) ?? wallets.find((w) => w.leagueId === null);

  return (
    <>
      <PageHeader
        title={wallet?.leagueName ?? t("Votre portefeuille virtuel")}
        description={wallet?.leagueName ? t("Portefeuille de ligue : il ne partage rien avec votre portefeuille principal.") : t("De l'argent fictif, les cours et les règles de la Bourse de Casablanca, impôt compris.")}
      />
      {wallets.length > 1 && wallet ? (
        <Choice
          id="wallet"
          className="mb-8 max-w-sm"
          label={t("Portefeuille affiché")}
          value={wallet.leagueId ?? "main"}
          onChange={(v) => router.replace(v === "main" ? "/portefeuille" : `/portefeuille?ligue=${v}`, { scroll: false })}
          options={wallets.map((w) => [w.leagueId ?? "main", w.leagueName ?? t("Portefeuille principal")])}
        />
      ) : null}
      {wallet ? (
        <WalletView key={wallet.id} wallet={wallet} />
      ) : error ? (
        <EmptyState action={t("Réessayer")} onAction={() => void loadWallets()}>
          {errorText(error)}
        </EmptyState>
      ) : (
        <EmptyState className="min-h-96">{t("Chargement du portefeuille.")}</EmptyState>
      )}
      {mode === "local" && signedOut ? (
        <p className="mt-14 border-t pt-6 text-base text-muted-foreground">
          {t("Ce portefeuille est enregistré sur cet appareil seulement. Un compte gratuit ouvre un portefeuille classé, consultable partout.")}{" "}
          <Link href="/inscription" className={TEXT_LINK}>
            {t("Créer un compte")}
          </Link>
        </p>
      ) : null}
    </>
  );
}

function WalletView({ wallet }: { wallet: Wallet }) {
  const { quotes } = useMarket();
  const now = useNow();
  const { state } = wallet;
  const priceOf = (c: string) => quotes[c]?.price ?? null;
  const v = valuate(state, priceOf);
  const gain = v.value - wallet.startCapital;
  const realised = state.trades.reduce((s, x) => s + x.gain - x.tax, 0);
  const latent = v.positions.reduce((s, p) => s + (p.gain ?? 0), 0);
  const series = performanceSeries(state.snapshots);
  const ended = wallet.window && now ? Date.parse(wallet.window.endsAt) <= now.getTime() : false;

  return (
    <>
      <div className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Valeur totale" value={formatMAD(v.value, { decimals: 0 })} hint={`${formatPercent(gain / wallet.startCapital, { signed: true })} ${t("depuis le départ")}`} hintTone={tone(gain)} />
        <Kpi label="Liquidités" value={formatMAD(v.cash, { decimals: 0 })} hint={t("{pct} du portefeuille", { pct: formatPercent(v.value > 0 ? v.cash / v.value : 0, { decimals: 0 }) })} />
        <Kpi label="Plus-value latente" value={formatMAD(latent, { decimals: 0, signed: true })} hint={t("Avant impôt, sur les titres détenus")} />
        <Kpi label="Gain encaissé" value={formatMAD(realised, { decimals: 0, signed: true })} hint={t("Après impôt, sur les titres vendus")} />
      </div>
      <QuotesNote className="mt-4" />
      {v.partial ? <p className="mt-2 text-sm text-warning">{t("Au moins une société n'a pas de cours : sa ligne est comptée au coût d'achat.")}</p> : null}
      {state.rejected.length > 0 ? (
        <div className="mt-6 flex flex-wrap items-start justify-between gap-4 border-y py-4" role="status">
          <ul className="min-w-0 space-y-1 text-base">
            {state.rejected.map((r) => (
              <li key={r.order.id}>
                <span className="text-warning">{t("Ordre annulé")}</span>{comma()}{describe(r.order)}. {errorText(r.reason)}
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" onClick={() => void dismissRejected(wallet.id)}>
            {t("J'ai compris")}
          </Button>
        </div>
      ) : null}

      <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <Section title={t("Vos positions")}>
            {v.positions.length === 0 ? (
              <EmptyState href="/bourse" action={t("Parcourir la cote")}>
                {t("Vous ne détenez encore aucune action.")}
              </EmptyState>
            ) : (
              <table className="w-full table-fixed text-base sm:table-auto">
                <thead>
                  <tr className="border-y text-sm text-muted-foreground">
                    <th scope="col" className="py-2 text-start font-medium">{t("Société")}</th>
                    <th scope="col" className="hidden py-2 ps-4 text-end font-medium sm:table-cell">{t("Quantité")}</th>
                    <th scope="col" className="hidden py-2 ps-4 text-end font-medium whitespace-nowrap md:table-cell">{t("Coût moyen")}</th>
                    <th scope="col" className="hidden py-2 ps-4 text-end font-medium md:table-cell">{t("Cours")}</th>
                    <th scope="col" className="w-32 py-2 ps-4 text-end font-medium sm:w-auto">{t("Valeur")}</th>
                  </tr>
                </thead>
                <tbody>
                  {v.positions.map((p) => (
                    <tr key={p.code} className="relative border-b transition-colors hover:bg-subtle">
                      <th scope="row" className="py-3 text-start font-normal">
                        <Link href={`/bourse/${p.code}`} className="block truncate font-medium after:absolute after:inset-0 after:content-['']">
                          {companyName(p.code)}
                        </Link>
                        <span className="block text-sm text-muted-foreground sm:hidden">{tn(p.qty, "{n} action", "{n} actions", { n: units(p.qty) })}</span>
                      </th>
                      <td className="hidden ps-4 text-end sm:table-cell">{units(p.qty)}</td>
                      <td className="hidden ps-4 text-end md:table-cell">{formatNumber(p.avg)}</td>
                      <td className="hidden ps-4 text-end md:table-cell">{p.price === null ? EMPTY : formatNumber(p.price)}</td>
                      <td className="ps-4 text-end whitespace-nowrap">
                        {formatNumber(p.value)}
                        <Change value={p.gainPct === null ? null : p.gainPct * 100} className="block text-sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Section>

          {state.orders.length > 0 ? (
            <Section title={t("Ordres en attente")} note={t("Ils s'exécutent pendant la séance, dès que le cours le permet.")}>
              <ul className="divide-y border-y">
                {state.orders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="text-base">{describe(o)}</p>
                      <p className="text-sm text-muted-foreground">
                        {o.limit === null ? t("Au marché") : t("Limite à {price}", { price: formatMAD(o.limit) })}{comma()}{t("passé le {time}", { time: formatDateTime(o.createdAt) })}
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => void cancelOrder(wallet.id, o.id).catch(() => loadWallets())}>
                      {t("Annuler l'ordre")}
                    </Button>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>
        <div className="h-fit rounded-2xl border p-6 lg:sticky lg:top-8">
          <h2 className="mb-5 text-xl font-semibold tracking-tight">{t("Passer un ordre")}</h2>
          {ended ? <p className="text-base text-muted-foreground">{t("La ligue est terminée : ce portefeuille n'accepte plus d'ordre.")}</p> : <OrderForm wallets={[wallet]} walletId={wallet.id} />}
        </div>
      </div>

      <Section title={t("Votre portefeuille face au MASI")} note={t("Les deux courbes partent de 100 au premier jour suivi. Un point est enregistré chaque jour où vous ouvrez le site.")}>
        {series.length < 2 ? (
          <EmptyState>{t("La courbe apparaîtra à partir du deuxième jour.")}</EmptyState>
        ) : (
          <div className="border-t pt-6">
            <LinesChart
              data={series.map((p) => ({ x: Date.parse(`${p.date}T12:00:00Z`), wallet: p.wallet, masi: p.masi }))}
              series={[
                { key: "wallet", label: t("Votre portefeuille"), color: "var(--brand)" },
                { key: "masi", label: "MASI", color: "var(--chart-4)", dashed: true },
              ]}
              formatX={(x) => formatDate(new Date(x))}
              formatY={(n) => formatNumber(n, { decimals: 0 })}
              formatValue={(n) => formatNumber(n, { decimals: 1 })}
              summary={t("Portefeuille à {wallet}, MASI à {masi}, base 100.", { wallet: formatNumber(series[series.length - 1].wallet, { decimals: 1 }), masi: formatNumber(series[series.length - 1].masi, { decimals: 1 }) })}
            />
          </div>
        )}
      </Section>

      {v.positions.length > 0 ? (
        <Section title={t("Répartition par secteur")} note={t("Un portefeuille concentré sur un secteur suit les hauts et les bas de ce secteur.")}>
          <Donut
            className="border-t pt-6"
            restLabel={t("Autres secteurs")}
            slices={weights(v.positions, (c) => companyOf(c)?.sector ?? "autres").map((w) => ({ label: t(SECTOR_LABELS[w.key as keyof typeof SECTOR_LABELS]), value: w.value, display: formatMAD(w.value, { decimals: 0 }) }))}
          />
        </Section>
      ) : null}

      {state.trades.length > 0 ? (
        <Section title={t("Historique des opérations")}>
          <History wallet={wallet} />
        </Section>
      ) : null}

      {wallet.leagueId ? null : (
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t pt-6">
          <p className="text-base text-muted-foreground">{t("Repartir de zéro efface les positions, les ordres et l'historique.")}</p>
          <Confirm
            trigger={<Button variant="outline">{t("Réinitialiser le portefeuille")}</Button>}
            title={t("Réinitialiser le portefeuille ?")}
            description={t("Vous retrouverez {amount} de liquidités. Vos positions, vos ordres et votre historique seront effacés.", { amount: formatMAD(wallet.startCapital, { decimals: 0 }) })}
            action={t("Tout effacer")}
            onConfirm={() => resetWallet(wallet.id)}
          />
        </div>
      )}
    </>
  );
}

const describe = (o: Pick<Order, "side" | "qty" | "code">): string => {
  const vars = { qty: units(o.qty), name: companyName(o.code) };
  return o.side === "buy" ? t("Achat de {qty} {name}", vars) : t("Vente de {qty} {name}", vars);
};

function History({ wallet }: { wallet: Wallet }) {
  const [all, setAll] = React.useState(false);
  const trades = [...wallet.state.trades].reverse();
  return (
    <>
      <ul className="divide-y border-y">
        {(all ? trades : trades.slice(0, 10)).map((x) => (
          <li key={x.id} className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0">
              <p className="text-base">{describe(x)}</p>
              <p className="text-sm text-muted-foreground">
                {t("{price} l'action, le {time}", { price: formatMAD(x.price), time: formatDateTime(x.at) })}
              </p>
            </div>
            <div className="shrink-0 text-end">
              <p className="text-base">{formatMAD(x.qty * x.price * (x.side === "buy" ? -1 : 1) - x.tax, { signed: true })}</p>
              {x.side === "sell" ? <p className={cn("text-sm", toneOf(x.gain))}>{t("Gain {gain}, impôt {tax}", { gain: formatMAD(x.gain, { signed: true }), tax: formatMAD(x.tax) })}</p> : null}
            </div>
          </li>
        ))}
      </ul>
      {!all && trades.length > 10 ? (
        <Button variant="outline" className="mt-4" onClick={() => setAll(true)}>
          {t("Afficher les {n} opérations", { n: trades.length })}
        </Button>
      ) : null}
    </>
  );
}
