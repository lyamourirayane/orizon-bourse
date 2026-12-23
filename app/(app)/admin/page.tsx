import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { pageMeta } from "@/lib/meta";

export const metadata: Metadata = {
  ...pageMeta("Administration", "Gestion des comptes."),
  robots: { index: false },
};

export default function Page() {
  return <AdminPage />;
}
