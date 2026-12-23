import type { Metadata } from "next";
import { DashboardPage } from "@/components/portfolio/dashboard-page";
import { lessonSummaries } from "@/lib/academy/lessons";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = pageMeta("Tableau de bord", "Votre portefeuille virtuel, les indices MASI et MASI 20 et les plus fortes variations de la séance.");

export default function Page() {
  return <DashboardPage lessons={lessonSummaries()} />;
}
