import type { Metadata } from "next";
import { Suspense } from "react";
import { NewsPage } from "@/components/news/news-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Actualités de la Bourse", "Les titres de la presse boursière marocaine, rattachés aux sociétés cotées."),
};

export default function Page() {
  return (
    <Suspense>
      <NewsPage />
    </Suspense>
  );
}
