/** Adresse publique du site, pour les balises de partage et le plan du site. */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
export const SITE_NAME = "Orizon Bourse";
export const SITE_DESCRIPTION =
  "Suivez les sociétés cotées à la Bourse de Casablanca, gérez un portefeuille virtuel de 100 000 dirhams et apprenez à investir, en français, en anglais et en arabe.";
