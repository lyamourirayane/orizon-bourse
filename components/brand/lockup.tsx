"use client";

import Link from "next/link";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { OrizonWordmark } from "./orizon-wordmark";

export function Lockup({ href = "/", onNavigate, className }: { href?: string; onNavigate?: () => void; className?: string }) {
  return (
    <Link href={href} onClick={onNavigate} dir="ltr" lang="fr" aria-label={t("Orizon Bourse, accueil")} className={cn("inline-flex shrink-0 items-center gap-3 rounded-md py-1 text-foreground", className)}>
      <OrizonWordmark className="h-6 w-auto" />
      <span className="border-s ps-3 text-base font-medium" aria-hidden="true">
        Bourse
      </span>
    </Link>
  );
}
