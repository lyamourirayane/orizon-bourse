"use client";

import Link from "next/link";
import { Lockup } from "@/components/brand/lockup";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ROW_LINK, TEXT_LINK } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { COMPANIES } from "@/lib/market/companies";
import { cn } from "@/lib/utils";
import { SaleCalculator } from "./sale-calculator";

const TOOLS: { href: string; name: string; body: string; cta: string }[] = [
  { href: "/bourse", name: "La cote", body: "Les {n} sociétés cotées, avec leur cours, leur valorisation, leurs actionnaires et ce que la presse en dit.", cta: "Voir la cote" },
  { href: "/portefeuille", name: "Le portefeuille virtuel", body: "100 000 dirhams fictifs, des ordres au marché ou à cours limité, et une comparaison quotidienne avec le MASI.", cta: "Passer un premier ordre" },
  { href: "/academie", name: "L'Académie", body: "Des modules courts sur trois niveaux, écrits pour le marché marocain, chacun validé par un quiz.", cta: "Commencer un module" },
  { href: "/classement", name: "Les ligues", body: "Le même capital pour tous, une date de début, une date de fin, et un classement recalculé aux cours du moment.", cta: "Voir le classement" },
  { href: "/actualites", name: "L'actualité", body: "Les titres de la presse boursière marocaine réunis au même endroit et rattachés aux sociétés qu'ils citent.", cta: "Lire les titres" },
  { href: "/simulateurs", name: "Les simulateurs", body: "Ce que devient une épargne régulière une fois l'inflation retirée, et ce que coûte un crédit une fois la TVA ajoutée.", cta: "Faire un calcul" },
];

const RULES: { title: string; body: string }[] = [
  { title: "Un ordre attend l'ouverture quand la Bourse est fermée.", body: "Le simulateur suit les horaires de Casablanca et le calendrier des jours fériés." },
  { title: "L'impôt est retenu à chaque vente gagnante.", body: "15 % de la plus-value, et rien sur une perte." },
  { title: "Une donnée manquante reste manquante.", body: "Un tiret remplace un chiffre non publié : aucune valeur n'est estimée à la place de la source." },
  { title: "Le site se consulte sans compte.", body: "Cours, modules, quiz, actualités, classement et simulateurs sont ouverts. Seul le portefeuille virtuel demande une inscription." },
];

export function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
      <header className="flex h-20 items-center justify-between gap-3">
        <Lockup />
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          <Button asChild variant="outline" size="sm" className="hidden md:inline-flex">
            <Link href="/connexion">{t("Se connecter")}</Link>
          </Button>
          <Button asChild size="sm" className="max-[359px]:hidden">
            <Link href="/tableau-de-bord">{t("Ouvrir l'application")}</Link>
          </Button>
        </div>
      </header>

      <main id="contenu">
        <section className="max-w-4xl pt-16 pb-20 sm:pt-24 sm:pb-28">
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl">{t("Apprenez la Bourse de Casablanca sans risquer un dirham.")}</h1>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
            {t("Orizon Bourse réunit les sociétés cotées, un portefeuille virtuel soumis aux règles du marché et des cours écrits pour les investisseurs marocains.")}
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            <Button asChild size="lg">
              <Link href="/bourse">{t("Voir les sociétés cotées")}</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/portefeuille">{t("Ouvrir un portefeuille")}</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="calc" className="border-t pt-16">
          <h2 id="calc" className="font-display max-w-3xl text-3xl sm:text-4xl">{t("Une vente gagnante ne rapporte pas tout son gain.")}</h2>
          <p className="mt-4 mb-10 max-w-2xl text-lg text-muted-foreground">{t("L'État retient 15 % de la plus-value. Ce calcul est celui que le portefeuille virtuel applique à chacune de vos ventes.")}</p>
          <SaleCalculator />
        </section>

        <section aria-labelledby="tools" className="pt-24 sm:pt-32">
          <h2 id="tools" className="font-display max-w-3xl text-3xl sm:text-4xl">{t("Vous lisez une société, vous l'achetez fictivement, vous suivez le résultat.")}</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{t("Chaque écran utilise les mêmes cours et les mêmes règles.")}</p>
          <ul className="mt-10 border-t">
            {TOOLS.map((x) => (
              <li key={x.href} className="border-b">
                <Link href={x.href} className={cn(ROW_LINK, "group grid gap-x-8 gap-y-2 py-6 md:grid-cols-[14rem_minmax(0,1fr)_13rem] md:items-baseline")}>
                  <span className="text-xl font-semibold tracking-tight">{t(x.name)}</span>
                  <span className="text-base text-muted-foreground">{t(x.body, { n: COMPANIES.length })}</span>
                  <span className="text-base font-medium underline decoration-foreground/30 underline-offset-4 group-hover:decoration-foreground md:text-end">{t(x.cta)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="rules" className="pt-24 sm:pt-32">
          <h2 id="rules" className="font-display max-w-3xl text-3xl sm:text-4xl">{t("Le simulateur se comporte comme le marché, contraintes comprises.")}</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            {t("Les sources, les calculs et leurs limites sont décrits sur une page dédiée.")}{" "}
            <Link href="/methode" className={cn(TEXT_LINK, "whitespace-nowrap")}>
              {t("Lire la méthode")}
            </Link>
          </p>
          <dl className="mt-10 grid gap-x-16 md:grid-cols-2">
            {RULES.map((r) => (
              <div key={r.title} className="border-t py-6">
                <dt className="text-lg font-semibold tracking-tight">{t(r.title)}</dt>
                <dd className="mt-2 text-base normal-nums text-muted-foreground">{t(r.body)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-20 rounded-3xl bg-action px-6 py-14 text-action-foreground sm:mt-28 sm:px-12 sm:py-20">
          <h2 className="font-display max-w-3xl text-3xl sm:text-5xl">{t("Entraînez-vous avec 100 000 dirhams fictifs.")}</h2>
          <p className="mt-4 max-w-xl text-lg opacity-80">{t("Le compte est gratuit et ne demande pas de carte bancaire. Il ouvre un portefeuille virtuel, une place au classement et les ligues.")}</p>
          <div className="mt-8 flex flex-wrap gap-2">
            <Button asChild size="lg" className="bg-action-foreground text-action shadow-none">
              <Link href="/inscription">{t("Créer un compte gratuit")}</Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="border border-action-foreground/30 text-action-foreground hover:bg-action-foreground/10 hover:text-action-foreground">
              <Link href="/connexion">{t("Se connecter")}</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="mt-16 flex flex-col gap-6 border-t py-10 text-sm text-muted-foreground md:flex-row md:items-start md:justify-between">
        <p className="max-w-xl">{t("Orizon Bourse est un outil pédagogique. Il ne passe aucun ordre sur le marché et ne donne aucun conseil en investissement.")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/methode" className={TEXT_LINK}>
            {t("Sources et méthode")}
          </Link>
          <div className="flex items-center gap-2 sm:hidden">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
      </footer>
    </div>
  );
}
