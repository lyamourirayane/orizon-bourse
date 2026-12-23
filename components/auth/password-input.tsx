"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { passwordStrength, STRENGTH_LABELS, type PasswordStrength } from "@/lib/auth/password";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Champ mot de passe avec bouton Afficher / Masquer (le focus reste dans le champ). */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pe-12 font-sans", className)} spellCheck={false} autoCapitalize="none" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        onMouseDown={(e) => e.preventDefault()}
        aria-pressed={visible}
        aria-label={visible ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}
        className="absolute top-1 end-1 flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

const TONES: Record<PasswordStrength, string> = {
  0: "bg-muted",
  1: "bg-negative",
  2: "bg-warning",
  3: "bg-positive",
  4: "bg-positive",
};

/** Jauge de robustesse (4 segments) + libellé annoncé aux lecteurs d'écran. */
export function StrengthMeter({ password, id }: { password: string; id?: string }) {
  const score = passwordStrength(password);
  return (
    <div id={id} className="flex items-center gap-4" aria-live="polite">
      <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("h-1 rounded-full transition-colors duration-300", i <= score ? TONES[score] : "bg-muted")} />
        ))}
      </div>
      <span className="caption min-w-[10ch] text-end text-muted-foreground">
        {score ? t(STRENGTH_LABELS[score]) : t("8 caractères min.")}
      </span>
    </div>
  );
}
