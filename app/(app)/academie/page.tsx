import type { Metadata } from "next";
import { AcademyPage } from "@/components/academy/academy-page";
import { lessonSummaries } from "@/lib/academy/lessons";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = pageMeta("Académie", "Des modules courts pour apprendre à investir à la Bourse de Casablanca, chacun suivi d'un quiz.");

export default function Page() {
  return <AcademyPage lessons={lessonSummaries()} />;
}
