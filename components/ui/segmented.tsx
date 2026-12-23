"use client";

import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

/** Contrôle segmenté (choix unique), basé sur Toggle Group Radix : navigation clavier par flèches. */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  label,
  className,
  size = "default",
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: { value: T; label: React.ReactNode }[];
  label: string;
  className?: string;
  size?: "default" | "sm";
}) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onValueChange(v as T)}
      aria-label={label}
      className={cn("inline-flex rounded-full bg-muted p-1", className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          className={cn(
            "flex-1 rounded-full px-2 text-base whitespace-nowrap text-muted-foreground transition-[background-color,color,box-shadow] duration-200 ease-out",
            "hover:text-foreground data-[state=on]:bg-background data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:shadow-[0_1px_2px_rgb(0_0_0/0.08)]",
            size === "sm" ? "h-6 text-sm sm:px-2.5" : "h-8 sm:px-4",
          )}
        >
          {typeof o.label === "string" ? t(o.label) : o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
