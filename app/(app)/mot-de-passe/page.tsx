import type { Metadata } from "next";
import { ResetForm } from "@/components/auth/forms";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Mot de passe oublié", "Choisissez un nouveau mot de passe."),
  robots: { index: false },
};

export default function Page() {
  return <ResetForm />;
}
