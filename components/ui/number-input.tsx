"use client";

import * as React from "react";
import { formatNumber, parseAmount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Input } from "./input";
import { t } from "@/lib/i18n";

export interface NumberInputProps extends Omit<React.ComponentProps<"input">, "value" | "onChange" | "type"> {
  value: number;
  /** Appelé uniquement avec une valeur valide (dans les bornes). */
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  integer?: boolean;
  /** Unité affichée à droite : "MAD", "%", "ans"… */
  suffix?: string;
  decimals?: number;
  /** Message d'erreur courant (remonté au parent pour l'affichage via <Field>). */
  onErrorChange?: (error: string | null) => void;
}

/**
 * Saisie numérique à la française ("12 500,50"), sans les défauts de <input type="number">.
 * - Hors focus : valeur formatée. Au focus : texte libre.
 * - Une saisie invalide n'est JAMAIS propagée : le parent garde la dernière valeur valide
 *   (le calcul ne se casse pas pendant qu'on tape) et l'erreur est signalée.
 */
export function NumberInput({
  value, onValueChange, min, max, integer, suffix, decimals = 2, onErrorChange, className, onFocus, onBlur, ...props
}: NumberInputProps) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const display = draft ?? formatNumber(value, { decimals, minDecimals: 0 });

  function validate(text: string): string | null {
    const n = parseAmount(text);
    if (n === null) return t("Nombre attendu");
    if (integer && !Number.isInteger(n)) return t("Nombre entier attendu");
    if (n < min || n > max) return t("Entre {min} et {max}", { min: formatNumber(min, { decimals: 0 }), max: formatNumber(max, { decimals: 0 }) }) + (suffix ? ` ${suffix}` : "");
    return null;
  }

  return (
    <div className="relative">
      <Input
        {...props}
        inputMode="decimal"
        autoComplete="off"
        value={display}
        className={cn(suffix && "pe-12", className)}
        onFocus={(e) => {
          setDraft(formatNumber(value, { decimals, minDecimals: 0 }));
          onFocus?.(e);
        }}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          const error = validate(text);
          onErrorChange?.(error);
          if (!error) onValueChange(parseAmount(text)!);
        }}
        onBlur={(e) => {
          setDraft(null);
          onErrorChange?.(null);
          onBlur?.(e);
        }}
      />
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-sm text-muted-foreground">{suffix}</span>
      ) : null}
    </div>
  );
}
