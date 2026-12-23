import type { Metadata } from "next";
import { MapPage } from "@/components/market/map-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("La carte du marché", "Toute la Bourse de Casablanca en une image : 82 sociétés par secteur, taille selon la liquidité, couleur selon la variation."),
};

export default function Page() {
  return <MapPage />;
}
