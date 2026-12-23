"use client";

import * as React from "react";
import Link from "next/link";
import { EmptyState, TEXT_LINK } from "@/components/layout/page";
import { formatDate } from "@/lib/format";
import { comma, t } from "@/lib/i18n";
import { companyName } from "@/lib/market/companies";
import { THEME_LABELS } from "@/lib/news/labels";
import { parseKeywordId } from "@/lib/news/keywords";
import { SOURCES } from "@/lib/news/sources";
import { useFeed, type FeedItem } from "@/lib/stores/news";

export function keywordLabel(id: string): string {
  const k = parseKeywordId(id);
  return !k ? id : k.kind === "company" ? companyName(k.ticker) : t(THEME_LABELS[k.theme]);
}

export function NewsRow({ item, compact, heading: Title = "h3", children }: { item: FeedItem; compact?: boolean; heading?: "h2" | "h3"; children?: React.ReactNode }) {
  return (
    <article className="py-5">
      <Title className="text-lg font-semibold tracking-tight">
        <a href={item.url} target="_blank" rel="noreferrer" className="decoration-foreground/30 underline-offset-4 hover:underline">
          {item.title}
        </a>
      </Title>
      {item.excerpt && !compact ? <p className="mt-1 line-clamp-3 max-w-3xl text-base text-muted-foreground">{item.excerpt}</p> : null}
      <p className="mt-2 text-sm text-muted-foreground">
        {SOURCES[item.source].name}
        {item.publishedAt ? `${comma()}${formatDate(item.publishedAt)}` : ""}
        {item.translated ? ` (${t("traduction automatique")})` : ""}
      </p>
      {item.insight ? (
        <div className="mt-4 max-w-3xl border-t pt-3">
          <p className="caption text-muted-foreground">{t("Le commentaire d'Orizon")}</p>
          <p className="mt-1 text-base whitespace-pre-line" lang={item.insight.lang} dir="auto">
            {item.insight.body}
          </p>
        </div>
      ) : null}
      {item.keywords.length > 0 && !compact ? (
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label={t("Mots-clés")}>
          {item.keywords.map((k) => (
            <li key={k}>
              <Link href={`/actualites?mot=${encodeURIComponent(k)}`} className={TEXT_LINK}>
                {keywordLabel(k)}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {children}
    </article>
  );
}

/** Derniers articles, éventuellement limités à un mot-clé. */
export function NewsList({ keyword, limit, empty, compact }: { keyword?: string; limit: number; empty: string; compact?: boolean }) {
  const feed = useFeed();
  const items = (feed.data?.items ?? []).filter((i) => !keyword || i.keywords.includes(keyword)).slice(0, limit);
  if (!feed.data) {
    return feed.loading ? (
      <EmptyState>{t("Chargement des articles.")}</EmptyState>
    ) : (
      <EmptyState action={t("Réessayer")} onAction={feed.reload}>
        {t("Les actualités n'ont pas pu être chargées.")}
      </EmptyState>
    );
  }
  if (items.length === 0) return <EmptyState>{empty}</EmptyState>;
  return (
    <div className="divide-y border-y">
      {items.map((i) => (
        <NewsRow key={i.id} item={i} compact={compact} />
      ))}
    </div>
  );
}
