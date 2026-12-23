"use client";

import Link from "next/link";
import { EmptyState } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { formatMAD } from "@/lib/format";
import { t } from "@/lib/i18n";
import { useAuth } from "@/lib/stores/auth";
import { START_CAPITAL } from "@/lib/trading/engine";

/** Adresse d'un écran de compte, avec la page où revenir ensuite. */
export const accountHref = (page: "/inscription" | "/connexion", back: string): string => `${page}?suite=${encodeURIComponent(back)}`;

export function AccountButtons({ back }: { back: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild size="lg">
        <Link href={accountHref("/inscription", back)}>{t("Créer un compte gratuit")}</Link>
      </Button>
      <Button asChild size="lg" variant="outline">
        <Link href={accountHref("/connexion", back)}>{t("Se connecter")}</Link>
      </Button>
    </div>
  );
}

/** Ce que reçoit un visiteur qui demande un ordre sans compte : la raison, puis les deux façons de continuer. */
export function OrderGate({ back }: { back: string }) {
  const disabled = useAuth((s) => s.status === "disabled");
  return disabled ? <p className="text-base text-muted-foreground">{t("Les comptes ne sont pas encore activés sur ce site : le portefeuille virtuel ouvrira avec eux.")}</p> : <AccountButtons back={back} />;
}

const INCLUDED: { title: string; body: string }[] = [
  { title: "{amount} fictifs au départ", body: "Vous pouvez repartir de zéro quand vous le voulez." },
  { title: "Des ordres au marché ou à cours limité", body: "Ils s'exécutent pendant la séance, aux cours affichés sur le site." },
  { title: "Un résultat après impôt", body: "15 % de chaque plus-value sont retenus, comme sur un compte-titres." },
  { title: "Une place au classement et dans les ligues", body: "Votre performance est comparée à celle du MASI et des autres membres." },
];

/** Page Portefeuille sans compte. */
export function PortfolioGate() {
  const disabled = useAuth((s) => s.status === "disabled");
  if (disabled) {
    return (
      <EmptyState href="/bourse" action={t("Parcourir la cote")}>
        {t("Les comptes ne sont pas encore activés sur ce site : le portefeuille virtuel ouvrira avec eux.")}
      </EmptyState>
    );
  }
  return (
    <>
      <AccountButtons back="/portefeuille" />
      <p className="mt-4 max-w-xl text-base text-muted-foreground">{t("Le compte garde vos positions d'un appareil à l'autre. Aucune carte bancaire n'est demandée.")}</p>
      <dl className="mt-14 grid gap-x-12 md:grid-cols-2">
        {INCLUDED.map((x) => (
          <div key={x.title} className="border-t py-6">
            <dt className="text-lg font-semibold tracking-tight">{t(x.title, { amount: formatMAD(START_CAPITAL, { decimals: 0 }) })}</dt>
            <dd className="mt-1 text-base normal-nums text-muted-foreground">{t(x.body)}</dd>
          </div>
        ))}
      </dl>
      <EmptyState href="/bourse" action={t("Parcourir la cote")}>
        {t("Le reste du site est ouvert sans compte.")}
      </EmptyState>
    </>
  );
}
