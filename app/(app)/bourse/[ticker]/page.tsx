import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StockPage } from "@/components/market/stock-page";
import { COMPANIES, companyOf } from "@/lib/market/companies";
import { pageMeta } from "@/lib/meta";

type Props = { params: Promise<{ ticker: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => COMPANIES.map((c) => ({ ticker: c.code }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const company = companyOf((await params).ticker);
  return company ? pageMeta(`${company.name} (${company.code})`, `${company.name} à la Bourse de Casablanca : cours, valorisation, dividende et actionnaires.`) : {};
}

export default async function Page({ params }: Props) {
  const company = companyOf((await params).ticker);
  if (!company) notFound();
  return <StockPage company={company} />;
}
