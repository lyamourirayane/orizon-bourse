import type { Metadata } from "next";
import { MarketPage } from "@/components/market/market-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Les sociétés cotées à Casablanca", "Cours, valorisation, dividende et performance des 80 sociétés cotées à la Bourse de Casablanca."),
};

export default function Page() {
  return <MarketPage />;
}
