import type { Metadata } from "next";
import { MacroPage } from "@/components/macro/macro-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Macroéconomie du Maroc", "Taux directeur, inflation, croissance et emploi au Maroc, avec les principaux marchés mondiaux."),
};

export default function Page() {
  return <MacroPage />;
}
