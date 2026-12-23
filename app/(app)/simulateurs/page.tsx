import type { Metadata } from "next";
import { SimulatorsPage } from "@/components/simulators/simulators-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Simulateurs de placement et de crédit", "Calculez une épargne après inflation ou le coût complet d'un crédit marocain, TVA et assurance comprises."),
};

export default function Page() {
  return <SimulatorsPage />;
}
