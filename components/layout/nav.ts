import { BookOpen, Calculator, CandlestickChart, Globe, LayoutDashboard, LayoutPanelLeft, Newspaper, Trophy, Wallet, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
}
export const NAV: NavItem[] = [
  { href: "/tableau-de-bord", label: "Tableau de bord", short: "Accueil", icon: LayoutDashboard },
  { href: "/bourse", label: "Bourse", short: "Bourse", icon: CandlestickChart },
  { href: "/carte", label: "Carte du marché", short: "Carte", icon: LayoutPanelLeft },
  { href: "/portefeuille", label: "Portefeuille", short: "Portefeuille", icon: Wallet },
  { href: "/classement", label: "Classement et ligues", short: "Classement", icon: Trophy },
  { href: "/academie", label: "Académie", short: "Académie", icon: BookOpen },
  { href: "/actualites", label: "Actualités", short: "Actualités", icon: Newspaper },
  { href: "/macroeconomie", label: "Macroéconomie", short: "Macro", icon: Globe },
  { href: "/simulateurs", label: "Simulateurs", short: "Simulateurs", icon: Calculator },
];
/** Barre du bas, sur mobile : cinq entrées, le reste dans le menu. */
export const BOTTOM_NAV = ["/tableau-de-bord", "/bourse", "/portefeuille", "/academie", "/actualites"].map((h) => NAV.find((n) => n.href === h)!);

export const isActive = (pathname: string, href: string): boolean => pathname === href || pathname.startsWith(`${href}/`);
