"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Settings, UserRound } from "lucide-react";
import { Lockup } from "@/components/brand/lockup";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { t } from "@/lib/i18n";
import { useAuth } from "@/lib/stores/auth";
import { cn } from "@/lib/utils";
import { BOTTOM_NAV, NAV, isActive } from "./nav";
import { SessionLine } from "./session-line";

/** Cadre de l'application : barre latérale sur ordinateur, barre supérieure et barre du bas sur mobile. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh lg:ps-64">
      <aside aria-label={t("Menu")} className="fixed inset-y-0 start-0 z-40 hidden w-64 border-e bg-background lg:flex">
        <SidebarContent />
      </aside>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-background px-4 sm:px-6 lg:hidden">
        <Lockup />
        <MobileMenu />
      </header>
      <main id="contenu" className="mx-auto w-full max-w-6xl px-4 pt-8 pb-28 sm:px-6 lg:px-10 lg:pt-12 lg:pb-16">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}

function MobileMenu() {
  const [open, setOpen] = React.useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("Ouvrir le menu")}>
          <Menu aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent className="max-w-80 sm:max-w-80" aria-describedby={undefined}>
        <SheetTitle className="sr-only">{t("Menu")}</SheetTitle>
        <SidebarContent onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

function BottomNav() {
  const pathname = usePathname();
  return (
    <nav aria-label={t("Navigation principale")} className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {BOTTOM_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium", active ? "text-foreground" : "text-muted-foreground")}
              >
                <item.icon className="size-5" strokeWidth={active ? 2.25 : 1.75} aria-hidden="true" />
                <span className="max-w-full truncate px-0.5">{t(item.short)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const ROW = "flex h-10 items-center gap-3 rounded-lg px-3 text-base transition-colors duration-200";

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { status, account } = useAuth();
  const link = (item: { href: string; label: string; icon: React.ComponentType<{ className?: string }> }) => {
    const active = isActive(pathname, item.href);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(ROW, active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}
        >
          <item.icon className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </Link>
      </li>
    );
  };
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-7">
        <Lockup onNavigate={onNavigate} />
      </div>
      <SessionLine className="mx-4 border-y px-3 py-4" />
      <nav aria-label={t("Navigation principale")} className="mt-4 min-h-0 flex-1 overflow-y-auto px-4">
        <ul className="space-y-1">{NAV.map((n) => link({ ...n, label: t(n.label) }))}</ul>
      </nav>
      <div className="shrink-0 border-t p-4">
        <ul className="space-y-1">
          {account?.isAdmin ? link({ href: "/admin", label: t("Administration"), icon: Settings }) : null}
          {status === "signed-in"
            ? link({ href: "/compte", label: account?.name || t("Mon compte"), icon: UserRound })
            : link({ href: "/connexion", label: t("Se connecter"), icon: UserRound })}
        </ul>
        <div className="mt-4 flex items-center justify-between ps-3">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}
