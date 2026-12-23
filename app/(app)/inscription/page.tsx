import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/forms";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Créer un compte", "Un compte gratuit pour le classement, les ligues et la synchronisation de vos appareils."),
};

export default function Page() {
  return <SignupForm />;
}
