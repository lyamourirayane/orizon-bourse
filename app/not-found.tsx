import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/layout/messages";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false } };

export default function NotFound() {
  return <NotFoundMessage />;
}
