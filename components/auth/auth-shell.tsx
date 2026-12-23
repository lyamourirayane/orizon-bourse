"use client";

import type * as React from "react";
import Link from "next/link";
import { TEXT_LINK } from "@/components/layout/page";

/** Écrans de compte : une colonne, alignée à gauche comme le reste de l'application. */
export function AuthShell({ title, description, footer, children }: { title: string; description?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="max-w-md">
      <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
      {description ? <p className="mt-3 text-lg text-muted-foreground">{description}</p> : null}
      <div className="mt-8">{children}</div>
      {footer ? <div className="mt-8 space-y-2 border-t pt-6 text-base text-muted-foreground">{footer}</div> : null}
    </div>
  );
}

export function AuthSwitch({ question, href, action }: { question: string; href: string; action: string }) {
  return (
    <p>
      {question}{" "}
      <Link href={href} className={TEXT_LINK}>
        {action}
      </Link>
    </p>
  );
}

/** Message au niveau du formulaire, au-dessus du bouton. */
export function FormAlert({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "info" }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={tone === "error" ? "border-y border-negative/40 py-3 text-base text-negative" : "border-y py-3 text-base"}>
      {children}
    </p>
  );
}
