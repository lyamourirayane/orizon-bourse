import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Mon compte", "Votre nom, votre mot de passe et vos données."),
  robots: { index: false },
};

export default function Page() {
  return <AccountPage />;
}
