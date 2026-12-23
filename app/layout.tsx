import type * as React from "react";
import type { Metadata, Viewport } from "next";
import { Fragment_Mono, IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { AppData } from "@/components/layout/app-data";
import { SkipLink } from "@/components/layout/skip-link";
import { TooltipProvider } from "@/components/ui/tooltip";
import { localeInitScript } from "@/lib/i18n/locale-store";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { themeInitScript } from "@/lib/stores/theme-store";
import "./globals.css";

/** Une seule famille pour le texte et les titres : Inter variable (axe opsz, coupe Display automatique en grand). */
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], axes: ["opsz"], display: "swap" });
const fragmentMono = Fragment_Mono({ variable: "--font-fragment-mono", subsets: ["latin"], weight: "400", display: "swap", preload: false });
/** Inter n'a pas de caractères arabes ; chargée seulement quand l'interface passe en arabe. */
const arabic = IBM_Plex_Sans_Arabic({ variable: "--font-arabic", subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], display: "swap", preload: false });

const TITLE = "Orizon Bourse, apprendre la Bourse de Casablanca";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: "%s | Orizon Bourse" },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, title: TITLE, description: SITE_DESCRIPTION, locale: "fr_MA", alternateLocale: ["en_US", "ar_MA"] },
  twitter: { card: "summary_large_image", title: TITLE, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${fragmentMono.variable} ${arabic.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: localeInitScript }} />
      </head>
      <body className="min-h-svh">
        <AppData />
        <LocaleProvider>
          <SkipLink />
          <TooltipProvider>{children}</TooltipProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
