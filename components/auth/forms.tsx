"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { accountHref } from "@/components/portfolio/account-gate";
import { SITE_NAME } from "@/lib/site";
import { useAuth } from "@/lib/stores/auth";
import { getSupabase } from "@/lib/supabase/client";
import { AuthShell, AuthSwitch, FormAlert } from "./auth-shell";
import { PasswordInput, StrengthMeter } from "./password-input";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN = 8;
const MAX = 72;

/** Les réponses de Supabase sont en anglais et parfois bavardes : on n'en affiche que la conséquence. */
function authError(e: { code?: string; status?: number; message?: string } | null): string {
  switch (e?.code) {
    case "invalid_credentials":
      return t("L'adresse ou le mot de passe est incorrect.");
    case "email_not_confirmed":
      return t("Confirmez d'abord votre adresse avec le lien reçu par e-mail.");
    case "user_already_exists":
    case "email_exists":
      return t("Un compte existe déjà avec cette adresse.");
    case "weak_password":
      return t("Ce mot de passe est trop facile à deviner. Choisissez-en un plus long.");
    case "same_password":
      return t("Le nouveau mot de passe doit être différent de l'ancien.");
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return t("Trop de tentatives. Patientez quelques minutes avant de réessayer.");
    default:
      return e?.status === 429 ? t("Trop de tentatives. Patientez quelques minutes avant de réessayer.") : t("La demande n'a pas abouti. Vérifiez votre connexion puis réessayez.");
  }
}

/** Destination après connexion : un chemin du site uniquement, jamais une adresse externe. */
function useDestination(fallback: string): string {
  const next = useSearchParams().get("suite");
  return next && /^\/(?![/\\])[\w\-/?=&%:.]*$/.test(next) ? next : fallback;
}

function Gate({ children }: { children: React.ReactNode }) {
  const status = useAuth((s) => s.status);
  if (status !== "disabled") return <>{children}</>;
  return (
    <AuthShell title={t("Les comptes ne sont pas activés")}>
      <EmptyState href="/bourse" action={t("Parcourir la cote")}>
        {t("Le reste du site est ouvert sans compte : vos favoris et vos scores restent sur cet appareil.")}
      </EmptyState>
    </AuthShell>
  );
}

type Errors = Record<string, string | undefined>;
function focusFirst(errors: Errors): boolean {
  const first = Object.keys(errors).find((k) => errors[k]);
  if (first) document.getElementById(first)?.focus();
  return Boolean(first);
}

export function LoginForm() {
  const router = useRouter();
  const destination = useDestination("/tableau-de-bord");
  const status = useAuth((s) => s.status);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<Errors>({});
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (status === "signed-in") router.replace(destination);
  }, [status, destination, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Errors = { email: EMAIL.test(email.trim()) ? undefined : "Indiquez une adresse e-mail complète.", password: password ? undefined : "Indiquez votre mot de passe." };
    setErrors(next);
    setFailure(null);
    if (focusFirst(next)) return;
    setBusy(true);
    const { error } = await getSupabase()!.auth.signInWithPassword({ email: email.trim(), password }).catch(() => ({ error: {} }));
    setBusy(false);
    if (error) setFailure(authError(error));
  }

  return (
    <Gate>
      <AuthShell
        title={t("Connectez-vous à votre compte")}
        footer={
          <>
            <AuthSwitch question={t("Vous n'avez pas de compte ?")} href={accountHref("/inscription", destination)} action={t("Créer un compte")} />
            <AuthSwitch question={t("Vous avez oublié votre mot de passe ?")} href="/mot-de-passe" action={t("Le réinitialiser")} />
          </>
        }
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <Field id="email" label={t("Adresse e-mail")} error={errors.email}>
            <Input id="email" type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
          </Field>
          <Field id="password" label={t("Mot de passe")} error={errors.password}>
            <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(errors.password)} />
          </Field>
          {failure ? <FormAlert>{failure}</FormAlert> : null}
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? t("Connexion en cours") : t("Se connecter")}
          </Button>
        </form>
      </AuthShell>
    </Gate>
  );
}

export function SignupForm() {
  const router = useRouter();
  const destination = useDestination("/portefeuille");
  const status = useAuth((s) => s.status);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<Errors>({});
  const [failure, setFailure] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (status === "signed-in") router.replace(destination);
  }, [status, destination, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    const next: Errors = {
      name: clean.length >= 2 && clean.length <= 40 ? undefined : "Le nom doit compter entre 2 et 40 caractères.",
      email: EMAIL.test(email.trim()) ? undefined : "Indiquez une adresse e-mail complète.",
      password: password.length < MIN ? "Choisissez au moins 8 caractères." : password.length > MAX ? "Choisissez au plus 72 caractères." : undefined,
    };
    setErrors(next);
    setFailure(null);
    if (focusFirst(next)) return;
    setBusy(true);
    const { data, error } = await getSupabase()!
      .auth.signUp({ email: email.trim(), password, options: { data: { display_name: clean }, emailRedirectTo: `${window.location.origin}/tableau-de-bord` } })
      .catch(() => ({ data: null, error: {} }));
    setBusy(false);
    if (error) setFailure(authError(error));
    else if (!data?.session) setSent(true);
  }

  if (sent) {
    return (
      <AuthShell title={t("Consultez votre boîte de réception")} footer={<AuthSwitch question={t("Adresse déjà confirmée ?")} href={accountHref("/connexion", destination)} action={t("Se connecter")} />}>
        <p className="border-t pt-6 text-lg" role="status">
          {t("Un lien de confirmation vient d'être envoyé à {email}. Ouvrez-le sur cet appareil pour activer votre compte.", { email: email.trim() })}
        </p>
      </AuthShell>
    );
  }
  return (
    <Gate>
      <AuthShell
        title={t("Créez votre compte {site}", { site: SITE_NAME })}
        description={t("Il ouvre votre portefeuille virtuel, votre place au classement et les ligues. Le reste du site est accessible sans compte.")}
        footer={<AuthSwitch question={t("Vous avez déjà un compte ?")} href={accountHref("/connexion", destination)} action={t("Se connecter")} />}
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <Field id="name" label={t("Nom affiché")} error={errors.name} hint={t("Visible par tous dans le classement.")}>
            <Input id="name" autoComplete="nickname" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
          </Field>
          <Field id="email" label={t("Adresse e-mail")} error={errors.email}>
            <Input id="email" type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
          </Field>
          <Field id="password" label={t("Mot de passe")} error={errors.password}>
            <PasswordInput id="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby="strength" />
            <StrengthMeter password={password} id="strength" />
          </Field>
          {failure ? <FormAlert>{failure}</FormAlert> : null}
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? t("Création en cours") : t("Créer mon compte")}
          </Button>
          <p className="text-sm text-muted-foreground">{t("Votre portefeuille démarre à 100 000 MAD fictifs. Les favoris et les scores de cet appareil rejoignent votre compte.")}</p>
        </form>
      </AuthShell>
    </Gate>
  );
}

/** Nouveau mot de passe : partagé par le lien de réinitialisation et la page de compte. */
export function NewPasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = password.length < MIN ? "Choisissez au moins 8 caractères." : password.length > MAX ? "Choisissez au plus 72 caractères." : undefined;
    setError(next);
    setFailure(null);
    if (focusFirst({ "new-password": next })) return;
    setBusy(true);
    const res = await getSupabase()!.auth.updateUser({ password }).catch(() => ({ error: {} }));
    setBusy(false);
    if (res.error) return setFailure(authError(res.error));
    setPassword("");
    onDone();
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Field id="new-password" label={t("Nouveau mot de passe")} error={error}>
        <PasswordInput id="new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(error)} aria-describedby="new-strength" />
        <StrengthMeter password={password} id="new-strength" />
      </Field>
      {failure ? <FormAlert>{failure}</FormAlert> : null}
      <Button type="submit" disabled={busy} className="self-start">
        {t("Changer le mot de passe")}
      </Button>
    </form>
  );
}

export function ResetForm() {
  const router = useRouter();
  const { status, recovery } = useAuth();
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | undefined>();
  const [failure, setFailure] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  if (status === "signed-in" && recovery) {
    return (
      <AuthShell title={t("Choisissez un nouveau mot de passe")}>
        <NewPasswordForm
          onDone={() => {
            useAuth.setState({ recovery: false });
            router.replace("/compte");
          }}
        />
      </AuthShell>
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = EMAIL.test(email.trim()) ? undefined : "Indiquez une adresse e-mail complète.";
    setError(next);
    setFailure(null);
    if (focusFirst({ email: next })) return;
    setBusy(true);
    const res = await getSupabase()!.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/mot-de-passe` }).catch(() => ({ error: {} }));
    setBusy(false);
    if (res.error) setFailure(authError(res.error));
    else setSent(true);
  }
  return (
    <Gate>
      <AuthShell title={t("Réinitialisez votre mot de passe")} description={sent ? undefined : t("Nous vous envoyons un lien pour en choisir un nouveau.")} footer={<AuthSwitch question={t("Vous vous en souvenez ?")} href="/connexion" action={t("Se connecter")} />}>
        {sent ? (
          <p className="border-t pt-6 text-lg" role="status">
            {t("Si un compte existe pour {email}, un lien vient d'y être envoyé. Ouvrez-le dans ce navigateur.", { email: email.trim() })}
          </p>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            <Field id="email" label={t("Adresse e-mail")} error={error}>
              <Input id="email" type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(error)} />
            </Field>
            {failure ? <FormAlert>{failure}</FormAlert> : null}
            <Button type="submit" size="lg" disabled={busy}>
              {t("Envoyer le lien")}
            </Button>
          </form>
        )}
      </AuthShell>
    </Gate>
  );
}
