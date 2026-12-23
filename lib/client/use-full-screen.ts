"use client";

import * as React from "react";

/** Affichage plein écran dans la page : défilement bloqué, Échap pour sortir, focus rendu au bouton d'ouverture. */
export function useFullScreen() {
  const [full, setFull] = React.useState(false);
  const opener = React.useRef<HTMLButtonElement>(null);
  const closer = React.useRef<HTMLButtonElement>(null);

  const opened = React.useRef(false);
  React.useEffect(() => {
    if (!full) {
      // Le bouton d'ouverture peut avoir été retiré entre-temps : on le relit une fois la page réaffichée.
      if (opened.current) opener.current?.focus();
      opened.current = false;
      return;
    }
    opened.current = true;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closer.current?.focus();
    // Un menu ouvert intercepte Échap : il se ferme seul, et le plein écran reste.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setFull(false);
    // La page derrière n'est plus visible : la tabulation revient au bouton de fermeture.
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && !e.target.closest('[aria-modal="true"], [data-radix-popper-content-wrapper], [role="listbox"]')) closer.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
    };
  }, [full]);

  return { full, setFull, opener, closer };
}
