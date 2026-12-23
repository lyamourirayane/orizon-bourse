import type { Metadata } from "next";
import { MethodPage } from "@/components/marketing/method-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Sources et méthode", "D'où viennent les cours et les chiffres d'Orizon Bourse, et comment ils sont calculés."),
};

export default function Page() {
  return <MethodPage />;
}
