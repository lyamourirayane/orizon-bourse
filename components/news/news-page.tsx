"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormAlert } from "@/components/auth/auth-shell";
import { Choice } from "@/components/market/market-page";
import { EmptyState, PageHeader, TEXT_LINK } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorText } from "@/lib/client/api";
import { comma, getLocale, t } from "@/lib/i18n";
import { parseKeywordId } from "@/lib/news/keywords";
import { SOURCES, type SourceId } from "@/lib/news/sources";
import { useAuth } from "@/lib/stores/auth";
import { useFeed, type FeedItem } from "@/lib/stores/news";
import { NewsRow, keywordLabel } from "./news-list";

const PAGE = 20;
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function NewsPage() {
  const raw = useSearchParams().get("mot");
  const keyword = raw && parseKeywordId(raw) ? raw : null;
  const feed = useFeed();
  const isAdmin = useAuth((s) => s.account?.isAdmin ?? false);
  const [query, setQuery] = React.useState("");
  const [source, setSource] = React.useState<SourceId | "all">("all");
  const [count, setCount] = React.useState(PAGE);

  const items = feed.data?.items ?? [];
  const q = fold(query.trim());
  const shown = items.filter((i) => (!keyword || i.keywords.includes(keyword)) && (source === "all" || i.source === source) && (!q || fold(`${i.title} ${i.excerpt}`).includes(q)));
  const company = keyword ? parseKeywordId(keyword) : null;

  return (
    <>
      <PageHeader
        title={keyword ? t("Les articles sur : {word}", { word: keywordLabel(keyword) }) : t("L'actualité de la Bourse de Casablanca")}
        description={t("Les titres de la presse économique marocaine, avec un lien vers l'article complet chez son éditeur.")}
      >
        {keyword ? (
          <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-base">
            <Link href="/actualites" className={TEXT_LINK}>
              {t("Voir toutes les actualités")}
            </Link>
            {company?.kind === "company" ? (
              <Link href={`/bourse/${company.ticker}`} className={TEXT_LINK}>
                {t("Ouvrir la fiche de la société")}
              </Link>
            ) : null}
          </p>
        ) : null}
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="news-q">{t("Rechercher")}</Label>
          <Input id="news-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Un mot du titre")} />
        </div>
        <Choice id="news-source" label={t("Source")} value={source} onChange={(v) => setSource(v as SourceId | "all")} options={[["all", t("Toutes les sources")], ...Object.entries(SOURCES).map(([id, s]): [string, string] => [id, s.name])]} />
      </div>
      {feed.data && feed.data.failed.length > 0 && items.length > 0 ? (
        <p className="mt-4 text-sm text-warning">{t("Sources injoignables en ce moment : {names}.", { names: feed.data.failed.map((f) => SOURCES[f].name).join(comma()) })}</p>
      ) : null}
      <div className="mt-8">
        {!feed.data ? (
          feed.loading ? (
            <EmptyState>{t("Chargement des articles.")}</EmptyState>
          ) : (
            <EmptyState action={t("Réessayer")} onAction={feed.reload}>
              {t("Les actualités n'ont pas pu être chargées.")}
            </EmptyState>
          )
        ) : items.length === 0 ? (
          <EmptyState action={t("Réessayer")} onAction={feed.reload}>
            {t("Aucune source n'a répondu.")}
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState>{t("Aucun article ne correspond à cette recherche.")}</EmptyState>
        ) : (
          <div className="divide-y border-y">
            {shown.slice(0, count).map((i) => (
              <NewsRow key={i.id} item={i} heading="h2">
                {isAdmin ? <InsightEditor item={i} onSaved={feed.reload} /> : null}
              </NewsRow>
            ))}
          </div>
        )}
        {shown.length > count ? (
          <Button variant="outline" className="mt-6" onClick={() => setCount((c) => c + PAGE)}>
            {t("Afficher plus d'articles")}
          </Button>
        ) : null}
      </div>
    </>
  );
}

function InsightEditor({ item, onSaved }: { item: FeedItem; onSaved: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [body, setBody] = React.useState(item.insight?.body ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  async function save(text: string) {
    setBusy(true);
    setError(null);
    try {
      await api("/api/news", { method: "PUT", body: { id: item.id, body: text, lang: getLocale() } });
      setOpen(false);
      onSaved();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="mt-4">
          {item.insight ? t("Modifier le commentaire") : t("Ajouter un commentaire")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("Commentaire de la rédaction")}</DialogTitle>
          <DialogDescription>{item.title}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="insight">{t("Texte affiché sous l'article")}</Label>
          <textarea id="insight" value={body} maxLength={4000} rows={7} dir="auto" onChange={(e) => setBody(e.target.value)} className="w-full rounded-lg border border-input bg-background px-4 py-3 text-base focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15 focus-visible:ring-offset-0" />
        </div>
        {error ? <FormAlert>{error}</FormAlert> : null}
        <DialogFooter>
          {item.insight ? (
            <Button variant="outline" disabled={busy} onClick={() => void save("")}>
              {t("Retirer")}
            </Button>
          ) : null}
          <Button disabled={busy || !body.trim()} onClick={() => void save(body)}>
            {t("Publier")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
