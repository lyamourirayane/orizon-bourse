"use client";

import { formatDateTime, formatWeekday } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/client/use-now";
import type { SessionStatus } from "@/lib/market/session";
import { useMarket } from "@/lib/stores/market";
import { cn } from "@/lib/utils";

export function sessionTitle(s: SessionStatus): string {
  if (s.state === "open") return t("La séance est ouverte");
  if (s.state === "preopen") return t("La séance ouvre à 9 h 30");
  return t("La Bourse est fermée");
}
export function sessionDetail(s: SessionStatus): string {
  if (s.state === "open") return t("Clôture à 15 h 30, heure de Casablanca");
  if (s.state === "holiday" && s.holiday && s.nextOpen) return t("{holiday}. Reprise {day}", { holiday: t(s.holiday), day: formatWeekday(s.nextOpen) });
  if (s.state === "preopen") return t("Heure de Casablanca : {time}", { time: s.time });
  return s.nextOpen ? t("Prochaine séance {day}", { day: formatWeekday(s.nextOpen) }) : "";
}

/** État de la séance, en toutes lettres. La hauteur est réservée tant que l'heure n'est pas connue. */
export function SessionLine({ className }: { className?: string }) {
  const session = useSession();
  return (
    <div className={cn("min-h-[4.75rem]", className)}>
      {session ? (
        <>
          <p className={cn("text-sm font-medium", session.open && "text-positive")}>{sessionTitle(session)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{sessionDetail(session)}</p>
        </>
      ) : null}
    </div>
  );
}

/** Heure et fraîcheur des cours, affichées partout où l'on montre un prix. */
export function QuotesNote({ className }: { className?: string }) {
  const { status, asOf, stale } = useMarket();
  const text =
    status === "loading"
      ? t("Chargement des cours.")
      : !asOf
        ? t("Les cours sont indisponibles pour le moment. La page réessaie toute seule.")
        : stale
          ? t("La source ne répond pas : cours du {time}, à titre indicatif.", { time: formatDateTime(asOf) })
          : t("Cours différés TradingView, relevés le {time}.", { time: formatDateTime(asOf) });
  return <p className={cn("text-sm", stale || (status === "error" && !asOf) ? "text-warning" : "text-muted-foreground", className)}>{text}</p>;
}
