"use client";

import * as React from "react";
import Link from "next/link";
import { Maximize2, X } from "lucide-react";
import { ChartTooltip } from "@/components/charts/kit";
import { EmptyState, PageHeader } from "@/components/layout/page";
import { QuotesNote } from "@/components/layout/session-line";
import { Button } from "@/components/ui/button";
import { useFullScreen } from "@/lib/client/use-full-screen";
import { useSession } from "@/lib/client/use-now";
import { EMPTY, formatChange, formatCompactMAD, formatMAD, formatPercent } from "@/lib/format";
import { comma, getLocale, t } from "@/lib/i18n";
import { COMPANIES, SECTORS, SECTOR_LABELS, type Company, type Sector } from "@/lib/market/companies";
import { COLOR_CAP, changeOf, groupChange, intensity, liquidity, sizeOf, tileText, type PeriodKey, type SizeKey } from "@/lib/market/map";
import { marketCap } from "@/lib/market/metrics";
import type { Quote } from "@/lib/market/quotes";
import { layoutMap, sharesMoved, type MapTile } from "@/lib/market/treemap";
import { useMarket } from "@/lib/stores/market";
import { cn } from "@/lib/utils";
import { Choice } from "./market-page";

const SIZES: { value: SizeKey; label: string; note: string }[] = [
  { value: "liquidity", label: "Liquidité moyenne", note: "La surface d'une case suit le montant échangé en moyenne par séance, sur les 30 dernières. Pour une introduction récente, la période est plus courte." },
  { value: "session", label: "Échanges de la séance", note: "La surface d'une case suit le montant échangé pendant la dernière séance." },
  { value: "cap", label: "Capitalisation", note: "La surface d'une case suit la capitalisation de la société." },
];
const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: "day", label: "Jour" },
  { value: "week", label: "Semaine" },
  { value: "month", label: "Mois" },
  { value: "ytd", label: "Depuis janvier" },
];

interface Item {
  company: Company;
  quote: Quote | undefined;
  change: number | null;
}

/** Du gris au vert ou au rouge. Le texte blanc reste lisible sur toute l'échelle (voir --map-* dans globals.css). */
const colorOf = (change: number | null, cap: number): string => {
  if (change === null) return "var(--map-none)";
  const i = intensity(change, cap);
  return `color-mix(in oklab, var(${i < 0 ? "--map-down" : "--map-up"}) ${Math.round(Math.abs(i) * 100)}%, var(--map-flat))`;
};

export function MapPage() {
  const { quotes, status, asOf } = useMarket();
  const today = useSession()?.date ?? "2026-12-31";
  const [size, setSize] = React.useState<SizeKey>("liquidity");
  const [period, setPeriod] = React.useState<PeriodKey>("day");
  const [sector, setSector] = React.useState<Sector | "all">("all");
  const { full, setFull, opener, closer } = useFullScreen();

  const items = React.useMemo(
    () => new Map(COMPANIES.map((company): [string, Item] => [company.code, { company, quote: quotes[company.code], change: changeOf(period, company, quotes[company.code], today) }])),
    [quotes, period, today],
  );
  // Dernières clôtures enregistrées, source en panne : pas de volumes, donc on retombe sur la capitalisation.
  const measured = React.useMemo(() => COMPANIES.some((c) => sizeOf(size, c, quotes[c.code]) > 0), [quotes, size]);
  const metric: SizeKey = measured ? size : "cap";

  const all = [...items.values()];
  const count = (test: (v: number) => boolean) => all.filter((i) => i.change !== null && test(i.change)).length;
  const traded = all.reduce((s, i) => s + (i.quote?.turnover ?? 0), 0);
  const summary = [
    t("{n} en hausse", { n: count((v) => v >= 0.005) }),
    t("{n} en baisse", { n: count((v) => v <= -0.005) }),
    t("{n} sans variation", { n: count((v) => Math.abs(v) < 0.005) }),
    ...(traded > 0 ? [t("{amount} échangés pendant la séance", { amount: formatCompactMAD(traded) })] : []),
  ];

  const controls = (
    <>
      <Choice id="map-size" label={t("Taille des cases")} value={size} onChange={(v) => setSize(v as SizeKey)} options={SIZES.map((s) => [s.value, t(s.label)])} />
      <Choice id="map-period" label={t("Couleur : variation")} value={period} onChange={(v) => setPeriod(v as PeriodKey)} options={PERIODS.map((p) => [p.value, t(p.label)])} />
      <Choice id="map-sector" label={t("Secteur")} value={sector} onChange={(v) => setSector(v as Sector | "all")} options={[["all", t("Tous les secteurs")], ...SECTORS.map((s): [string, string] => [s, t(SECTOR_LABELS[s])])]} />
    </>
  );

  return (
    // Sur grand écran, la carte prend toute la largeur disponible à côté du menu.
    <div className="lg:mx-[min(0px,calc((100%-min(100vw-22rem,100rem))/2))]">
      <PageHeader
        title={t("La carte du marché")}
        description={t("Les {n} sociétés cotées à Casablanca, par secteur. Ouvrez une case pour voir la fiche, un secteur pour l'agrandir.", { n: COMPANIES.length })}
        actions={
          <Button asChild variant="outline">
            <Link href="/bourse">{t("Voir la liste")}</Link>
          </Button>
        }
      />
      <div className={cn(full && "fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background p-4")} {...(full ? { role: "dialog", "aria-modal": true, "aria-label": t("La carte du marché") } : {})}>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3 lg:grid-cols-[14rem_14rem_14rem_1fr]">
          {controls}
          <div className="flex sm:col-span-3 lg:col-span-1 lg:justify-end">
            {full ? (
              <Button ref={closer} variant="outline" onClick={() => setFull(false)}>
                <X aria-hidden="true" />
                {t("Fermer")}
              </Button>
            ) : (
              <Button ref={opener} variant="outline" onClick={() => setFull(true)}>
                <Maximize2 aria-hidden="true" />
                {t("Plein écran")}
              </Button>
            )}
          </div>
        </div>

        <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <p className="min-h-5 text-sm text-muted-foreground">{asOf ? summary.join(comma()) : null}</p>
          <Scale period={period} />
        </div>

        {asOf ? (
          <Treemap items={items} metric={metric} period={period} sector={sector} onSector={setSector} className={full ? "min-h-[60rem] flex-1 sm:min-h-[30rem]" : "h-[70rem] sm:h-[clamp(38rem,80svh,64rem)]"} />
        ) : (
          <EmptyState className="h-[70rem] sm:h-[clamp(38rem,80svh,64rem)]">{status === "loading" ? t("Chargement des cours.") : t("Les cours sont indisponibles pour le moment. La page réessaie toute seule.")}</EmptyState>
        )}
      </div>

      <QuotesNote className="mt-4" />
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t("La carte se met à jour toute seule, chaque minute pendant la séance.")}</p>
      <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
        {measured ? null : `${t("Les montants échangés ne sont pas disponibles pour le moment.")} `}
        {t(SIZES.find((s) => s.value === metric)!.note)} {t("Les plus petites gardent une taille minimale pour rester lisibles.")} {t("La variation d'un secteur est pondérée par la capitalisation.")}
      </p>
    </div>
  );
}

function Scale({ period }: { period: PeriodKey }) {
  const cap = COLOR_CAP[period];
  const steps = [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1].map((s) => s * cap);
  return (
    <ul dir="ltr" aria-label={t("Échelle des couleurs")} className="flex w-full overflow-hidden rounded-lg sm:w-auto">
      {steps.map((s) => (
        <li key={s} className="flex h-7 flex-1 items-center justify-center px-1 text-[13px] font-medium whitespace-nowrap text-white sm:w-14 sm:flex-none" style={{ backgroundColor: colorOf(s, cap) }}>
          {formatPercent(s / 100, { decimals: 0, signed: true })}
        </li>
      ))}
    </ul>
  );
}

function Treemap({ items, metric, period, sector, onSector, className }: { items: Map<string, Item>; metric: SizeKey; period: PeriodKey; sector: Sector | "all"; onSector: (s: Sector | "all") => void; className: string }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState<{ w: number; h: number } | null>(null);
  const [active, setActive] = React.useState<string | null>(null);

  React.useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const measure = () => setBox((b) => (b && b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const values = React.useMemo(
    () => Object.fromEntries([...items.values()].filter((i) => sector === "all" || i.company.sector === sector).map((i) => [i.company.code, sizeOf(metric, i.company, i.quote)])),
    [items, metric, sector],
  );
  // Les couleurs suivent chaque relevé ; les cases ne bougent que si les parts changent vraiment.
  const [shown, setShown] = React.useState({ metric, sector, values });
  if (shown.metric !== metric || shown.sector !== sector || sharesMoved(shown.values, values)) setShown({ metric, sector, values });

  const blocks = React.useMemo(() => {
    if (!box) return [];
    const groups = SECTORS.map((key) => ({ key, items: COMPANIES.filter((c) => c.sector === key && c.code in shown.values).map((c) => ({ key: c.code, value: shown.values[c.code] })) }));
    return layoutMap(groups, box.w, box.h, { header: 22, min: 1200, gap: 4 });
  }, [box, shown]);

  const hovered = active ? blocks.flatMap((b) => b.tiles).find((x) => x.key === active) : undefined;
  const cap = COLOR_CAP[period];

  return (
    <div ref={host} dir="ltr" className={cn("relative -mx-0.5", className)} onPointerLeave={() => setActive(null)}>
      {blocks.map((b) => {
        const change = groupChange(b.tiles.map((x) => items.get(x.key)!));
        const name = t(SECTOR_LABELS[b.key]);
        return (
          <section key={b.key} aria-label={name}>
            <button
              type="button"
              title={name}
              aria-pressed={sector === b.key}
              aria-label={sector === b.key ? t("Afficher tous les secteurs") : t("Agrandir le secteur {name}", { name })}
              onClick={() => {
                setActive(null);
                onSector(sector === b.key ? "all" : b.key);
              }}
              className="absolute flex items-center justify-between gap-2 overflow-hidden px-1 text-[13px] font-semibold whitespace-nowrap hover:underline"
              style={{ left: b.x, top: b.y, width: b.w, height: b.header }}
            >
              <span className="truncate" dir="auto">
                {name}
              </span>
              {b.w >= 190 ? <span className="shrink-0 font-medium text-muted-foreground">{formatChange(change)}</span> : null}
            </button>
            {b.tiles.map((x) => (
              <Tile key={x.key} tile={x} item={items.get(x.key)!} color={colorOf(items.get(x.key)!.change, cap)} active={active === x.key} onActive={setActive} />
            ))}
          </section>
        );
      })}
      {hovered && box ? <Details tile={hovered} item={items.get(hovered.key)!} box={box} /> : null}
    </div>
  );
}

const Tile = React.memo(function Tile({ tile, item, color, active, onActive }: { tile: MapTile; item: Item; color: string; active: boolean; onActive: (code: string | null) => void }) {
  const { company, change } = item;
  const w = Math.max(tile.w - 1, 0);
  const h = Math.max(tile.h - 1, 0);
  const text = tileText(company.code, w, h);
  return (
    <Link
      href={`/bourse/${company.code}`}
      prefetch={false}
      data-code={company.code}
      aria-label={`${company.name}${comma()}${formatChange(change)}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && onActive(company.code)}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && onActive(company.code)}
      onBlur={() => onActive(null)}
      className={cn(
        "absolute flex flex-col items-center justify-center overflow-hidden rounded-[3px] text-center leading-none text-white transition-colors duration-500 ease-out focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1",
        active && "z-10 ring-2 ring-foreground",
      )}
      style={{ left: tile.x, top: tile.y, width: w, height: h, backgroundColor: color }}
    >
      {text ? (
        <>
          <span className="font-semibold tracking-tight" style={{ fontSize: text.code }}>
            {company.code}
          </span>
          {text.name ? <span className="mt-1.5 max-w-full truncate px-2 text-[13px] leading-tight">{company.name}</span> : null}
          {text.change ? (
            <span className="mt-1 font-medium whitespace-nowrap" style={{ fontSize: text.change }}>
              {formatChange(change)}
            </span>
          ) : null}
        </>
      ) : null}
    </Link>
  );
});

const WIDTH = 284;
/** Fiche au survol, placée à côté de la case et toujours dans la carte. */
function Details({ tile, item, box }: { tile: MapTile; item: Item; box: { w: number; h: number } }) {
  const { company, quote } = item;
  const right = tile.x + tile.w + 8;
  const left = tile.x - WIDTH - 8;
  const x = right + WIDTH <= box.w ? right : left >= 0 ? left : Math.max(0, Math.min(tile.x + tile.w / 2 - WIDTH / 2, box.w - WIDTH));
  // Un nom long passe sur plusieurs lignes : la hauteur se mesure avant l'affichage.
  const card = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = React.useState(0);
  React.useLayoutEffect(() => setHeight(card.current?.offsetHeight ?? 0), [company, quote]);
  const y = Math.max(0, Math.min(tile.y + tile.h / 2 - height / 2, box.h - height));
  const amount = (v: number | null | undefined) => (typeof v === "number" && v > 0 ? formatCompactMAD(v) : EMPTY);
  const today = useSession()?.date ?? "2026-12-31";
  return (
    <div ref={card} aria-hidden="true" dir={getLocale() === "ar" ? "rtl" : "ltr"} className="pointer-events-none absolute z-20" style={{ left: x, top: y, width: WIDTH }}>
      <ChartTooltip
        title={`${company.name} (${company.code})`}
        rows={[
          { label: t("Cours"), value: quote ? formatMAD(quote.price) : EMPTY },
          ...PERIODS.map((p) => ({ label: t(p.label), value: formatChange(changeOf(p.value, company, quote, today)) })),
          { label: t("Liquidité moyenne"), value: amount(liquidity(quote)) },
          { label: t("Montant échangé"), value: amount(quote?.turnover) },
          { label: t("Capitalisation"), value: amount(marketCap(company.metrics, quote?.price)) },
        ]}
      />
    </div>
  );
}

