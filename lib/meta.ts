import type { Metadata } from "next";
import { SITE_NAME } from "./site";

/** Un bloc openGraph de page remplace celui du layout, image comprise : elle est donc redonnée ici. Le fichier vit dans app/. */
const image = (name: "opengraph" | "twitter") => ({
  url: `/${name}-image.png`,
  width: 1200,
  height: 630,
  alt: "Logo Orizon Bourse et la phrase « Apprenez la Bourse de Casablanca sans risquer un dirham. »",
});

/** Titre et description d'une page, repris dans les balises de partage. */
export const pageMeta = (title: string, description: string): Metadata => ({
  title,
  description,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "fr_MA", title: `${title} | ${SITE_NAME}`, description, images: [image("opengraph")] },
  twitter: { card: "summary_large_image", title: `${title} | ${SITE_NAME}`, description, images: [image("twitter")] },
});
