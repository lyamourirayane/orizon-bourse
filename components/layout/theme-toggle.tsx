"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { t } from "@/lib/i18n";
import { useThemeStore } from "@/lib/stores/theme-store";

/**
 * Les icônes sont pilotées par CSS (`dark:`) et non par l'état React :
 * le rendu serveur et le premier rendu client sont identiques, pas d'erreur d'hydratation.
 */
export function ThemeToggle() {
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label={t("Basculer le thème clair / sombre")}>
          <Moon className="dark:hidden" />
          <Sun className="hidden dark:block" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t("Thème clair / sombre")}</TooltipContent>
    </Tooltip>
  );
}
