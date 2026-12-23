import type { Metadata } from "next";
import { Suspense } from "react";
import { RankingPage } from "@/components/ranking/ranking-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Classement et ligues", "Le classement des portefeuilles virtuels et les ligues à durée limitée."),
};

export default function Page() {
  return (
    <Suspense>
      <RankingPage />
    </Suspense>
  );
}
