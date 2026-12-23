import * as React from "react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

export type KpiTone = "neutral" | "positive" | "negative" | "warning";

const toneClass: Record<KpiTone, string> = {
  neutral: "text-muted-foreground",
  positive: "text-positive",
  negative: "text-negative",
  warning: "text-warning",
};

export interface KpiProps extends React.ComponentProps<"div"> {
  /** Libellé discret au-dessus */
  label: string;
  /** Gros chiffre (déjà formaté) */
  value: React.ReactNode;
  /** Variation / précision en petit en dessous */
  hint?: React.ReactNode;
  hintTone?: KpiTone;
  /** Contenu additionnel (ex. barre de progression) */
  children?: React.ReactNode;
}

/** Indicateur : libellé · gros chiffre tabulaire · précision. Pas de carte : un filet en tête, aligné sur la grille. */
export function Kpi({ label, value, hint, hintTone = "neutral", className, children, ...props }: KpiProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2 border-t pt-4", className)} {...props}>
      <p className="caption text-muted-foreground">{t(label)}</p>
      <p className="font-display text-2xl tabular sm:text-3xl">{value}</p>
      {hint ? <p className={cn("text-sm tabular", toneClass[hintTone])}>{typeof hint === "string" ? t(hint) : hint}</p> : null}
      {children}
    </div>
  );
}
