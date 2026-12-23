"use client";

import * as React from "react";
import { Maximize2, X } from "lucide-react";
import { Section, TEXT_LINK } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { tvSymbol, tvUrl, type Company } from "@/lib/market/companies";
import { cn } from "@/lib/utils";
import { TradingViewWidget } from "./tradingview";

/** Graphique d'analyse : chandeliers, volumes, moyenne mobile, outils de dessin et plein écran. */
export function StockChart({ company, fallback }: { company: Company; fallback: React.ReactNode }) {
  const [full, setFull] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  // Une seule moyenne : le widget les trace toutes de la même couleur. Une société récente n'a pas encore 50 séances.
  const sessions = company.listed ? 20 : 50;
  const opener = React.useRef<HTMLButtonElement>(null);
  const closer = React.useRef<HTMLButtonElement>(null);
  // Lu une seule fois : changer la configuration recharge le graphique et efface les tracés.
  const [narrow] = React.useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches);

  React.useEffect(() => {
    if (!full) return;
    const button = opener.current;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closer.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      button?.focus();
    };
  }, [full]);

  return (
    <Section
      title={t("Évolution du cours")}
      note={t("Chandeliers, volumes et moyenne mobile à {n} séances. Graphique TradingView, cours différés.", { n: sessions })}
      actions={
        failed ? null : (
          <Button ref={opener} variant="outline" onClick={() => setFull(true)}>
            <Maximize2 aria-hidden="true" />
            {t("Plein écran")}
          </Button>
        )
      }
    >
      {/* Le cadre change de taille sans être déplacé : les tracés et l'indicateur choisis restent en place. */}
      <div className={cn(full && "fixed inset-0 z-50 flex flex-col bg-background")} {...(full ? { role: "dialog", "aria-modal": true, "aria-label": company.name } : {})}>
        {full ? (
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <p className="min-w-0 truncate text-lg font-semibold">{company.name}</p>
            <Button ref={closer} variant="outline" onClick={() => setFull(false)}>
              <X aria-hidden="true" />
              {t("Fermer")}
            </Button>
          </div>
        ) : null}
        <TradingViewWidget
          name="advanced-chart"
          className={full ? "min-h-0 flex-1 border-t" : "h-[30rem] rounded-2xl border bg-background sm:h-[clamp(34rem,80svh,48rem)]"}
          onFail={() => {
            setFailed(true);
            setFull(false);
          }}
          config={{
            symbol: tvSymbol(company.code),
            interval: "D",
            // Sur mobile, sans période imposée : le widget garde des bougies journalières, assez larges pour être lues.
            ...(narrow ? {} : { range: "12M" }),
            timezone: "Africa/Casablanca",
            style: "1",
            autosize: true,
            hide_side_toolbar: narrow,
            hide_volume: false,
            withdateranges: true,
            allow_symbol_change: false,
            save_image: true,
            studies: [{ id: "MASimple@tv-basicstudies", inputs: { length: sessions } }],
          }}
          fallback={fallback}
        />
      </div>
      <p className="mt-3 text-sm">
        <a href={tvUrl(company.code)} target="_blank" rel="noreferrer" className={TEXT_LINK}>
          {t("Ouvrir le graphique complet sur TradingView")}
        </a>
      </p>
    </Section>
  );
}
