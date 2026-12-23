"use client";

import Link from "next/link";
import { Lockup } from "@/components/brand/lockup";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

function Message({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <main id="contenu" className="mx-auto flex min-h-svh max-w-6xl flex-col px-4 sm:px-6 lg:px-10">
      <div className="flex h-20 items-center">
        <Lockup />
      </div>
      <div className="max-w-2xl py-24">
        <h1 className="font-display text-4xl sm:text-5xl">{title}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{body}</p>
        <div className="mt-8 flex flex-wrap gap-2">{children}</div>
      </div>
    </main>
  );
}
export const NotFoundMessage = () => (
  <Message title={t("Cette page n'existe pas.")} body={t("L'adresse est peut-être incomplète, ou la page a été déplacée.")}>
    <Button asChild>
      <Link href="/tableau-de-bord">{t("Aller au tableau de bord")}</Link>
    </Button>
    <Button asChild variant="outline">
      <Link href="/bourse">{t("Voir la cote")}</Link>
    </Button>
  </Message>
);
export const ErrorMessage = ({ retry }: { retry: () => void }) => (
  <Message title={t("Cette page n'a pas pu s'afficher.")} body={t("L'erreur vient du site, pas de vous. Vos données sont intactes.")}>
    <Button onClick={retry}>{t("Réessayer")}</Button>
  </Message>
);
