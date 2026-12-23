import type { Metadata } from "next";
import { Suspense } from "react";
import { PortfolioPage } from "@/components/portfolio/portfolio-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Portefeuille virtuel", "Un portefeuille de 100 000 dirhams fictifs, soumis aux horaires et à l'impôt de la Bourse de Casablanca."),
};

export default function Page() {
  return (
    <Suspense>
      <PortfolioPage />
    </Suspense>
  );
}
