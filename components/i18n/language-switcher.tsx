"use client";

import { useLocaleStore } from "@/lib/i18n/locale-store";
import { t, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const OPTIONS: { value: Locale; label: string; name: string }[] = [
  { value: "fr", label: "FR", name: "Français" },
  { value: "en", label: "EN", name: "English" },
  { value: "ar", label: "AR", name: "العربية" },
];

/** Sélecteur de langue compact (FR / EN / AR). */
export function LanguageSwitcher({ className }: { className?: string }) {
  const locale = useLocaleStore((s) => s.locale);
  const setLocale = useLocaleStore((s) => s.setLocale);
  return (
    <div role="group" aria-label={t("Langue")} className={cn("inline-flex h-8 items-center rounded-full bg-muted p-1", className)}>
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.value}
          aria-pressed={locale === o.value}
          title={o.name}
          onClick={() => setLocale(o.value)}
          className={cn(
            "h-6 rounded-full px-2 text-xs font-medium transition-colors duration-200",
            locale === o.value ? "bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)]" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
          <span className="sr-only"> {o.name}</span>
        </button>
      ))}
    </div>
  );
}
