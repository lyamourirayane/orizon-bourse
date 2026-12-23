import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/forms";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Créer un compte", "Un compte gratuit pour le portefeuille virtuel, le classement et les ligues."),
};

export default function Page() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
