import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/forms";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Connexion", "Connectez-vous à votre compte Orizon Bourse."),
};

export default function Page() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
