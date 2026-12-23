import type { MetadataRoute } from "next";
import { lessonSlugs } from "@/lib/academy/lessons";
import { COMPANIES } from "@/lib/market/companies";
import { SITE_URL } from "@/lib/site";

const PAGES = ["", "/tableau-de-bord", "/bourse", "/carte", "/portefeuille", "/classement", "/academie", "/actualites", "/macroeconomie", "/simulateurs", "/methode"];

export default function sitemap(): MetadataRoute.Sitemap {
  return [...PAGES, ...COMPANIES.map((c) => `/bourse/${c.code}`), ...lessonSlugs().map((s) => `/academie/${s}`)].map((path) => ({ url: `${SITE_URL}${path}` }));
}
