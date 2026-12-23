"use client";

import Link from "next/link";
import { Change } from "@/components/market/bits";
import { NewsList } from "@/components/news/news-list";
import { EmptyState, PageHeader, ROW_LINK, Section, TEXT_LINK } from "@/components/layout/page";
import { QuotesNote, sessionDetail, sessionTitle } from "@/components/layout/session-line";
import { Kpi } from "@/components/ui/kpi";
import { LEVEL_LABELS, nextLesson, passedCount, type LessonSummary } from "@/lib/academy/progress";
import { useSession } from "@/lib/client/use-now";
import { EMPTY, formatMAD, formatNumber, isolate } from "@/lib/format";
import { comma, pick, t, type Locale } from "@/lib/i18n";
import { COMPANIES, MASI, MASI20 } from "@/lib/market/companies";
import { ytdOf } from "@/lib/market/quotes";
import { movers, stockRow, type StockRow } from "@/lib/market/table";
import { valuate } from "@/lib/trading/engine";
import { useAuth } from "@/lib/stores/auth";
import { useMarket } from "@/lib/stores/market";
import { usePrefs } from "@/lib/stores/prefs";
import { useWallets } from "@/lib/stores/wallet";
import { cn } from "@/lib/utils";

export function DashboardPage({ lessons }: { lessons: Record<Locale, LessonSummary[]> }) {
  const { quotes, status } = useMarket();
  const session = useSession();
  const { favourites, scores } = usePrefs();
  const wallet = useWallets((s) => s.wallets.find((w) => w.leagueId === null));
  const year = Number((session?.date ?? "2026").slice(0, 4));
  const rows = COMPANIES.map((c) => stockRow(c, quotes, year));
  const { up, down } = movers(rows);
  const mine = rows.filter((r) => favourites.includes(r.company.code));
  const list = pick(lessons);
  const next = nextLesson(list, scores);
  const v = wallet ? valuate(wallet.state, (c) => quotes[c]?.price ?? null) : null;
  const perf = v && wallet ? v.value / wallet.startCapital - 1 : null;
  const visitor = useAuth((s) => s.status === "signed-out" || s.status === "disabled");
  const idle = wallet && wallet.state.trades.length + wallet.state.orders.length === 0;
  const index = (code: string) => (
    <Kpi
      label={code === MASI ? "MASI" : "MASI 20"}
      value={quotes[code] ? formatNumber(quotes[code].price) : EMPTY}
      hint={
        <>
          <Change value={quotes[code]?.change} /> {t("sur la séance")}{comma()}<Change value={ytdOf(code, quotes[code], year)} /> {t("depuis janvier")}
        </>
      }
    />
  );

  return (
    <>
      <PageHeader title={session ? sessionTitle(session) : t("Tableau de bord")} description={session ? sessionDetail(session) : " "} />
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Portefeuille virtuel"
          value={v ? formatMAD(v.value, { decimals: 0 }) : EMPTY}
          hint={
            visitor ? (
              <Link href="/portefeuille" className={TEXT_LINK}>
                {t("Ouvrir un portefeuille")}
              </Link>
            ) : perf === null ? (
              " "
            ) : idle ? (
              <Link href="/portefeuille" className={TEXT_LINK}>
                {t("Passer un premier ordre")}
              </Link>
            ) : (
              <>
                <Change value={perf * 100} /> {t("depuis le départ")}
              </>
            )
          }
        />
        {index(MASI)}
        {index(MASI20)}
        <Kpi label="Académie" value={isolate(`${passedCount(list, scores)} / ${list.length}`)} hint={t("modules validés")} />
      </div>
      <QuotesNote className="mt-4" />

      <div className="mt-14 grid gap-x-12 gap-y-14 md:grid-cols-2">
        <Movers title={t("Plus fortes hausses")} rows={up} empty={status === "loading" ? t("Chargement des cours.") : status === "error" ? t("En attente des cours.") : t("Aucune valeur en hausse pour le moment.")} />
        <Movers title={t("Plus fortes baisses")} rows={down} empty={status === "loading" ? t("Chargement des cours.") : status === "error" ? t("En attente des cours.") : t("Aucune valeur en baisse pour le moment.")} />
        {mine.length > 0 ? (
          <Movers title={t("Vos favoris")} rows={mine} empty="" />
        ) : (
          <Section title={t("Vos favoris")} className="mt-0">
            <EmptyState href="/bourse" action={t("Parcourir la cote")}>
              {t("Suivez une société en touchant son étoile.")}
            </EmptyState>
          </Section>
        )}
        <Section title={t("Votre prochain module")} className="mt-0">
          {next ? (
            <div className="border-t">
            <Link href={`/academie/${next.slug}`} className={cn(ROW_LINK, "block py-5")}>
              <span className="block text-lg font-semibold tracking-tight">{next.title}</span>
              <span className="mt-1 block text-base text-muted-foreground">{next.summary}</span>
              <span className="mt-2 block text-sm text-muted-foreground">
                {t("Niveau {level}", { level: t(LEVEL_LABELS[next.level]).toLowerCase() })}{comma()}{t("quiz de {n} questions", { n: next.questions })}
              </span>
            </Link>
            </div>
          ) : (
            <EmptyState href="/academie" action={t("Revoir un module")}>
              {t("Vous avez validé tous les modules.")}
            </EmptyState>
          )}
        </Section>
      </div>

      <Section
        title={t("À la une")}
        actions={
          <Link href="/actualites" className={cn(TEXT_LINK, "text-base")}>
            {t("Toutes les actualités")}
          </Link>
        }
      >
        <NewsList limit={4} compact empty={t("Aucune source n'a répondu.")} />
      </Section>
    </>
  );
}

function Movers({ title, rows, empty }: { title: string; rows: StockRow[]; empty: string }) {
  return (
    <Section title={title} className="mt-0">
      {rows.length === 0 ? (
        <EmptyState>{empty}</EmptyState>
      ) : (
        <ul className="border-t">
          {rows.map((r) => (
            <li key={r.company.code} className="border-b">
              <Link href={`/bourse/${r.company.code}`} className={cn(ROW_LINK, "flex items-center justify-between gap-4 py-3 text-base")}>
                <span className="min-w-0 truncate font-medium">{r.company.name}</span>
                <span className="flex shrink-0 gap-4">
                  <span className="text-muted-foreground">{r.price === null ? EMPTY : formatNumber(r.price)}</span>
                  <Change value={r.change} className="min-w-20 text-end" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
