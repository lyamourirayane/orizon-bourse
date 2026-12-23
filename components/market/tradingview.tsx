"use client";

import * as React from "react";
import { getLocale } from "@/lib/i18n";
import { useThemeStore } from "@/lib/stores/theme-store";
import { cn } from "@/lib/utils";

/**
 * Widget TradingView. Le script du fournisseur ne s'exécute que dans le conteneur créé ici, et seulement quand le bloc
 * approche de l'écran. S'il ne charge pas (réseau, bloqueur), `fallback` prend sa place.
 */
export function TradingViewWidget({ name, config, className, fallback, onFail }: { name: "advanced-chart" | "mini-symbol-overview"; config: Record<string, unknown>; className?: string; fallback: React.ReactNode; onFail?: () => void }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [failed, setFailed] = React.useState(false);
  const theme = useThemeStore((s) => s.theme);
  const json = JSON.stringify({ ...config, colorTheme: theme, theme, locale: getLocale() === "ar" ? "ar_AE" : getLocale() });

  const fail = React.useEffectEvent(() => {
    setFailed(true);
    onFail?.();
  });

  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    let timer = 0;
    const load = () => {
      const box = document.createElement("div");
      box.className = "tradingview-widget-container__widget";
      box.style.height = "100%";
      const script = document.createElement("script");
      script.src = `https://s3.tradingview.com/external-embedding/embed-widget-${name}.js`;
      script.async = true;
      script.textContent = json;
      script.onerror = () => fail();
      // Script chargé mais rien d'affiché : certains bloqueurs ne coupent que le cadre.
      timer = window.setTimeout(() => !el.querySelector("iframe") && fail(), 12_000);
      el.replaceChildren(box, script);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        load();
      },
      { rootMargin: "300px" },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      el.replaceChildren();
    };
  }, [name, json]);

  if (failed) return <>{fallback}</>;
  // Le script impose `height: 100%` à son conteneur : la taille voulue doit donc être portée par un parent.
  return (
    <div dir="ltr" className={cn("overflow-hidden", className)}>
      <div ref={host} className="tradingview-widget-container size-full" />
    </div>
  );
}
