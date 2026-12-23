"use client";

import { Star } from "lucide-react";
import { formatChange } from "@/lib/format";
import { t } from "@/lib/i18n";
import { companyName } from "@/lib/market/companies";
import { toggleFavourite, usePrefs } from "@/lib/stores/prefs";
import { cn } from "@/lib/utils";

export const toneOf = (v: number | null | undefined): string => (typeof v !== "number" || Math.abs(v) < 0.005 ? "text-muted-foreground" : v > 0 ? "text-positive" : "text-negative");

/** Variation en pourcentage : signe et couleur, jamais la couleur seule. */
export function Change({ value, className }: { value: number | null | undefined; className?: string }) {
  return <span className={cn("whitespace-nowrap", toneOf(value), className)}>{formatChange(value)}</span>;
}

export function FavouriteButton({ code, className }: { code: string; className?: string }) {
  const on = usePrefs((s) => s.favourites.includes(code));
  const label = on ? t("Retirer {name} des favoris", { name: companyName(code) }) : t("Ajouter {name} aux favoris", { name: companyName(code) });
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={() => toggleFavourite(code)}
      className={cn("inline-flex size-10 items-center justify-center rounded-full transition-colors hover:bg-accent", on ? "text-brand" : "text-muted-foreground hover:text-foreground", className)}
    >
      <Star className="size-4" fill={on ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}
