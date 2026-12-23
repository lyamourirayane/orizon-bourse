"use client";

import { PageHeader, Section } from "@/components/layout/page";
import { formatDate, formatPercent } from "@/lib/format";
import { t } from "@/lib/i18n";
import { FUNDAMENTALS_DATE } from "@/lib/market/companies";
import { CALENDAR_LAST_YEAR } from "@/lib/market/session";
import { CAPITAL_GAINS_RATE } from "@/lib/trading/engine";

export function MethodPage() {
  const blocks: { title: string; items: string[] }[] = [
    {
      title: t("Les cours"),
      items: [
        t("Les cours viennent du screener public de TradingView. Ils sont différés, relevés au plus une fois par minute et datés sur chaque page."),
        t("Quand la source ne répond pas, le dernier relevé reste affiché avec son heure, et aucun ordre n'est exécuté à ce prix."),
        t("En 2026, la performance depuis janvier se mesure depuis la clôture du 31 décembre 2025. À partir de 2027, elle reprend le chiffre publié par TradingView."),
        t("La petite courbe sur un an relie au plus sept cours connus. Aucun point intermédiaire n'est inventé."),
        t("Sur la carte du marché, la liquidité est le nombre moyen de titres échangés par séance sur 30 séances, multiplié par le cours. Une introduction récente se mesure sur 10 séances, ou à défaut sur la dernière."),
      ],
    },
    {
      title: t("Les chiffres des sociétés"),
      items: [
        t("Les bénéfices, dividendes, fonds propres et actionnaires proviennent d'un classeur arrêté au {date}. Les années 2026 et 2027 sont des estimations.", { date: formatDate(FUNDAMENTALS_DATE) }),
        t("Pour les sociétés introduites depuis, le site donne la capitalisation, le prix d'introduction et, s'ils sont connus, les actionnaires."),
        t("Les ratios de valorisation sont recalculés au cours affiché. Un ratio impossible à calculer n'est pas montré."),
      ],
    },
    {
      title: t("Le portefeuille virtuel"),
      items: [
        t("Les ordres s'exécutent de 9 h 30 à 15 h 30, heure de Casablanca, au cours affiché. Les fixings ne sont pas reproduits."),
        t("Pendant le Ramadan, la Bourse annonce des horaires réduits : le simulateur garde ses horaires habituels."),
        t("Une plus-value est taxée à {rate} au moment de la vente. Une moins-value ne réduit pas l'impôt des ventes suivantes, ce qui est plus sévère que la règle fiscale.", { rate: formatPercent(CAPITAL_GAINS_RATE, { decimals: 0 }) }),
        t("Les frais de courtage, les dividendes et la liquidité des titres ne sont pas pris en compte."),
        t("Lors d'une fusion, les actions détenues sont échangées à la parité officielle, à coût total inchangé. La fraction d'action restante est vendue au cours d'admission du nouveau titre."),
        t("Le cours et l'heure d'un ordre sont relus par le serveur : ils ne peuvent pas être modifiés depuis le navigateur."),
        t("Les jours fériés sont connus jusqu'en {year}. Les fêtes religieuses de 2027 sont des dates provisoires.", { year: CALENDAR_LAST_YEAR }),
      ],
    },
    {
      title: t("L'actualité"),
      items: [
        t("Seuls le titre, la date et l'extrait public sont repris, avec un lien vers l'article chez son éditeur."),
        t("Les versions anglaise et arabe des titres sont des traductions automatiques, signalées comme telles."),
      ],
    },
    {
      title: t("L'économie"),
      items: [t("Les séries annuelles viennent de la Banque mondiale. Le taux directeur est relevé à la main dans les communiqués de Bank Al-Maghrib.")],
    },
    {
      title: t("Vos données"),
      items: [
        t("Sans compte, vos favoris et vos scores restent dans ce navigateur."),
        t("Avec un compte, ils sont enregistrés sur le serveur avec votre portefeuille virtuel. Le classement est public : il montre votre nom affiché, vos liquidités, la valeur et la performance de votre portefeuille, jamais son détail ni votre adresse."),
        t("Les graphiques TradingView sont chargés depuis les serveurs de TradingView, qui voit alors votre adresse IP."),
      ],
    },
  ];
  return (
    <>
      <PageHeader title={t("D'où viennent les chiffres et comment ils sont calculés")} description={t("Orizon Bourse est un outil pédagogique : il ne donne aucun conseil en investissement.")} />
      <div className="max-w-3xl">
        {blocks.map((b) => (
          <Section key={b.title} title={b.title}>
            <ul className="divide-y border-y">
              {b.items.map((x) => (
                <li key={x} className="py-3 text-base">
                  {x}
                </li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
    </>
  );
}
