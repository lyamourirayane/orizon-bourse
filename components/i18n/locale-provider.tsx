"use client";

import * as React from "react";
import { Direction } from "radix-ui";
import { isRtl, setCurrentLocale } from "@/lib/i18n";
import { useLocaleStore } from "@/lib/i18n/locale-store";

/**
 * Applique la langue : variable de module (t(), formats), attribut `lang`, et remontage de l'arbre
 * (clé = langue) pour que chaque texte et chaque nombre soient recalculés.
 */
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocaleStore((s) => s.locale);
  setCurrentLocale(locale); // avant le rendu des enfants

  React.useEffect(() => {
    void useLocaleStore.persist.rehydrate();
  }, []);

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtl(locale) ? "rtl" : "ltr";
    document.documentElement.removeAttribute("data-locale-pending");
  }, [locale]);

  return (
    <Direction.Provider dir={isRtl(locale) ? "rtl" : "ltr"}>
      <React.Fragment key={locale}>{children}</React.Fragment>
    </Direction.Provider>
  );
}
