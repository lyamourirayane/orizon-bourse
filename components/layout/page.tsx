import type * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Titre de page : une phrase, un paragraphe, et l'action principale à droite s'il y en a une. */
export function PageHeader({ title, description, actions, children }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
          {description ? <p className="mt-3 text-lg text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </header>
  );
}

export function Section({ title, note, actions, className, children, id }: { title: React.ReactNode; note?: React.ReactNode; actions?: React.ReactNode; className?: string; children: React.ReactNode; id?: string }) {
  return (
    <section className={cn("mt-14 min-w-0 first:mt-0", className)} id={id}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          {note ? <p className="mt-1 text-base text-muted-foreground">{note}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** État vide : une phrase et une action. */
export function EmptyState({ children, href, action, onAction, className }: { children: React.ReactNode; href?: string; action?: string; onAction?: () => void; className?: string }) {
  const link = "font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground";
  return (
    <p className={cn("border-t py-6 text-base text-muted-foreground", className)}>
      {children}{" "}
      {href && action ? (
        <Link href={href} className={link}>
          {action}
        </Link>
      ) : onAction && action ? (
        <button type="button" onClick={onAction} className={link}>
          {action}
        </button>
      ) : null}
    </p>
  );
}

export const TEXT_LINK = "font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground";
/** Ligne cliquable : le fond de survol dépasse du texte, qui reste sur la ligne d'alignement. */
export const ROW_LINK = "-mx-4 px-4 rounded-xl transition-colors duration-200 hover:bg-subtle";
