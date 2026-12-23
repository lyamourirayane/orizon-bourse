"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Sparkline } from "@/components/charts/sparkline";
import { EmptyState, PageHeader } from "@/components/layout/page";
import { QuotesNote } from "@/components/layout/session-line";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EMPTY, formatCompactMAD, formatMultiple, formatNumber, formatPercent } from "@/lib/format";
import { t, tn } from "@/lib/i18n";
import { COMPANIES, MODE_LABELS, SECTOR_LABELS, SECTORS, type QuotationMode, type Sector } from "@/lib/market/companies";
import { FIRST_DESC, filterRows, sortRows, stockRow, type Sort, type SortKey } from "@/lib/market/table";
import { useSession } from "@/lib/client/use-now";
import { useMarket } from "@/lib/stores/market";
import { usePrefs } from "@/lib/stores/prefs";
import { cn } from "@/lib/utils";
import { Change, FavouriteButton } from "./bits";

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "name", label: "Société" },
  { key: "price", label: "Cours" },
  { key: "change", label: "Jour", className: "hidden sm:table-cell" },
  { key: "ytd", label: "Depuis janvier", className: "hidden md:table-cell" },
  { key: "cap", label: "Capitalisation", className: "hidden xl:table-cell" },
  { key: "per", label: "PER 2026", className: "hidden lg:table-cell" },
  { key: "yield", label: "Dividende", className: "hidden lg:table-cell" },
];
const SORTS: { value: string; label: string; sort: Sort }[] = [
  { value: "cap", label: "Capitalisation, plus grande d'abord", sort: { key: "cap", desc: true } },
  { value: "name", label: "Nom, de A à Z", sort: { key: "name", desc: false } },
  { value: "change", label: "Hausse du jour", sort: { key: "change", desc: true } },
  { value: "fall", label: "Baisse du jour", sort: { key: "change", desc: false } },
  { value: "ytd", label: "Hausse depuis janvier", sort: { key: "ytd", desc: true } },
  { value: "per", label: "PER, plus bas d'abord", sort: { key: "per", desc: false } },
  { value: "yield", label: "Dividende, plus élevé d'abord", sort: { key: "yield", desc: true } },
];

export function MarketPage() {
  const { quotes, history } = useMarket();
  const favourites = usePrefs((s) => s.favourites);
  const year = Number((useSession()?.date ?? "2026").slice(0, 4));
  const [query, setQuery] = React.useState("");
  const [sector, setSector] = React.useState<Sector | "all">("all");
  const [mode, setMode] = React.useState<QuotationMode | "all">("all");
  const [onlyFavourites, setOnlyFavourites] = React.useState(false);
  const [sort, setSort] = React.useState<Sort>({ key: "cap", desc: true });

  const rows = React.useMemo(() => COMPANIES.map((c) => stockRow(c, quotes, year)), [quotes, year]);
  const shown = sortRows(filterRows(rows, { query, sector, mode, favourites: onlyFavourites ? favourites : null }), sort);
  const sortBy = (key: SortKey) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: FIRST_DESC[key] }));
  const reset = () => {
    setQuery("");
    setSector("all");
    setMode("all");
    setOnlyFavourites(false);
  };
  const preset = SORTS.find((s) => s.sort.key === sort.key && s.sort.desc === sort.desc)?.value ?? "";

  return (
    <>
      <PageHeader
        title={t("Les sociétés cotées à Casablanca")}
        description={t("Comparez les {n} valeurs de la cote par cours, secteur, valorisation et dividende.", { n: COMPANIES.length })}
        actions={
          <Button asChild variant="outline">
            <Link href="/carte">{t("Voir la carte")}</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="q">{t("Rechercher")}</Label>
          <Input id="q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Nom ou code")} />
        </div>
        <Choice id="sector" label={t("Secteur")} value={sector} onChange={(v) => setSector(v as Sector | "all")} options={[["all", t("Tous les secteurs")], ...SECTORS.map((s): [string, string] => [s, t(SECTOR_LABELS[s])])]} />
        <Choice id="mode" label={t("Mode de cotation")} value={mode} onChange={(v) => setMode(v as QuotationMode | "all")} options={[["all", t("Tous les modes")], ["continu", t(MODE_LABELS.continu)], ["fixing", t(MODE_LABELS.fixing)]]} />
        <Choice
          id="sort"
          label={t("Trier par")}
          value={preset}
          onChange={(v) => setSort(SORTS.find((s) => s.value === v)!.sort)}
          options={SORTS.map((s) => [s.value, t(s.label)])}
          placeholder={t(COLUMNS.find((c) => c.key === sort.key)!.label)}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <label className="inline-flex cursor-pointer items-center gap-2 text-base">
          <input type="checkbox" checked={onlyFavourites} onChange={(e) => setOnlyFavourites(e.target.checked)} className="size-4 accent-[var(--brand)]" />
          {t("Mes favoris seulement")}
        </label>
        <p className="text-sm text-muted-foreground" role="status">
          {tn(shown.length, "{n} société", "{n} sociétés")}
        </p>
      </div>
      <QuotesNote className="mt-4" />

      {shown.length === 0 ? (
        <EmptyState className="mt-6" action={t("Effacer les filtres")} onAction={reset}>
          {onlyFavourites && favourites.length === 0 ? t("Vous n'avez pas encore de favori. Touchez l'étoile d'une société pour la suivre.") : t("Aucune société ne correspond à ces filtres.")}
        </EmptyState>
      ) : (
        <table className="mt-6 w-full table-fixed text-base sm:table-auto">
          <thead>
            <tr className="border-y text-sm font-medium text-muted-foreground">
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" aria-sort={sort.key === c.key ? (sort.desc ? "descending" : "ascending") : undefined} className={cn("p-0 font-medium", c.key === "name" ? "text-start" : "w-28 text-end sm:w-auto", c.className)}>
                  <button type="button" onClick={() => sortBy(c.key)} className={cn("inline-flex h-10 items-center gap-1 whitespace-nowrap hover:text-foreground", c.key !== "name" && "ps-4", sort.key === c.key && "text-foreground")}>
                    {t(c.label)}
                    {sort.key === c.key ? sort.desc ? <ArrowDown className="size-3.5" aria-hidden="true" /> : <ArrowUp className="size-3.5" aria-hidden="true" /> : null}
                  </button>
                </th>
              ))}
              <th scope="col" className="hidden w-28 ps-4 text-end font-medium whitespace-nowrap xl:table-cell">
                {t("Sur un an")}
              </th>
              <th scope="col" className="w-12 text-end">
                <span className="sr-only">{t("Favori")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.company.code} className="group relative border-b transition-colors hover:bg-subtle">
                <th scope="row" className="py-3 text-start font-normal">
                  <Link href={`/bourse/${r.company.code}`} className="block truncate font-medium after:absolute after:inset-0 after:content-[''] sm:max-w-64">
                    {r.company.name}
                  </Link>
                  <span className="block truncate text-sm text-muted-foreground">
                    <span className="font-mono text-xs">{r.company.code}</span> <span className="ps-2">{t(SECTOR_LABELS[r.company.sector])}</span>
                  </span>
                </th>
                <td className="ps-4 text-end whitespace-nowrap">
                  {r.price === null ? <span className="text-muted-foreground">{EMPTY}</span> : formatNumber(r.price)}
                  <Change value={r.change} className="block text-sm sm:hidden" />
                </td>
                <td className="hidden ps-4 text-end sm:table-cell">
                  <Change value={r.change} />
                </td>
                <td className="hidden ps-4 text-end md:table-cell">
                  <Change value={r.ytd} />
                </td>
                <td className="hidden ps-4 text-end whitespace-nowrap xl:table-cell">{r.cap === null ? EMPTY : formatCompactMAD(r.cap, { minDecimals: 2 })}</td>
                <td className="hidden ps-4 text-end lg:table-cell">{r.per === null ? EMPTY : formatMultiple(r.per)}</td>
                <td className="hidden ps-4 text-end lg:table-cell">{r.yield === null ? EMPTY : formatPercent(r.yield, { decimals: 1 })}</td>
                <td className="hidden ps-4 text-end xl:table-cell">
                  <Sparkline points={history[r.company.code]} />
                </td>
                <td className="text-end">
                  <FavouriteButton code={r.company.code} className="relative z-10 -me-2" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-6 max-w-3xl text-sm text-muted-foreground">
        {t("Cours en dirhams. Le PER et le dividende rapportent les estimations 2026 au cours affiché ; un tiret signale une donnée non publiée ou une société en perte.")}
      </p>
    </>
  );
}

export function Choice({ id, label, value, onChange, options, placeholder, className }: { id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][]; placeholder?: string; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
