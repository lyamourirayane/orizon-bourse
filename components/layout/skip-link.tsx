"use client";

import { t } from "@/lib/i18n";

export function SkipLink() {
  return (
    <a
      href="#contenu"
      className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-background focus:px-4 focus:py-2 focus:text-base"
    >
      {t("Aller au contenu")}
    </a>
  );
}
