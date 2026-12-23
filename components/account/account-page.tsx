"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FormAlert } from "@/components/auth/auth-shell";
import { NewPasswordForm } from "@/components/auth/forms";
import { EmptyState, PageHeader, Section } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/client/api";
import { t } from "@/lib/i18n";
import { loadAccount, signOut, useAuth, type Account } from "@/lib/stores/auth";

export function AccountPage() {
  const router = useRouter();
  const { status, account } = useAuth();
  const [changed, setChanged] = React.useState(false);
  if (status !== "signed-in") {
    return (
      <>
        <PageHeader title={t("Mon compte")} />
        {status === "loading" ? (
          <EmptyState>{t("Chargement du compte.")}</EmptyState>
        ) : status === "disabled" ? (
          <EmptyState href="/portefeuille" action={t("Ouvrir mon portefeuille")}>
            {t("Le site fonctionne sans inscription : votre portefeuille et vos scores restent sur cet appareil.")}
          </EmptyState>
        ) : (
          <EmptyState href="/connexion?suite=/compte" action={t("Se connecter")}>
            {t("Connectez-vous pour gérer votre compte.")}
          </EmptyState>
        )}
      </>
    );
  }
  return (
    <>
      <PageHeader
        title={t("Mon compte")}
        description={account?.email}
        actions={
          <Button variant="outline" onClick={() => void signOut().then(() => router.replace("/"))}>
            {t("Se déconnecter")}
          </Button>
        }
      />
      <div className="max-w-md">
        <Section title={t("Nom affiché")} note={t("Visible par les autres membres dans le classement.")}>{account ? <NameForm key={account.name} account={account} /> : null}</Section>
        <Section title={t("Mot de passe")}>
          <NewPasswordForm onDone={() => setChanged(true)} />
          {changed ? <div className="mt-4"><FormAlert tone="info">{t("Votre mot de passe a été changé.")}</FormAlert></div> : null}
        </Section>
        {account?.isPrincipal ? null : (
          <Section title={t("Supprimer le compte")} note={t("Vos portefeuilles, vos favoris et vos scores sont effacés avec lui.")}>
            <Confirm
              trigger={<Button variant="outline">{t("Supprimer mon compte")}</Button>}
              title={t("Supprimer votre compte ?")}
              description={t("Toutes vos données seront effacées. Cette action est définitive.")}
              action={t("Supprimer définitivement")}
              onConfirm={async () => {
                await api("/api/account", { method: "DELETE" });
                await signOut();
                router.replace("/");
              }}
            />
          </Section>
        )}
      </div>
    </>
  );
}

function NameForm({ account }: { account: Account }) {
  const [name, setName] = React.useState(account.name);
  const [error, setError] = React.useState<string | undefined>();
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const clean = name.trim();
    const next = clean.length >= 2 && clean.length <= 40 ? undefined : "Le nom doit compter entre 2 et 40 caractères.";
    setError(next);
    setFailure(null);
    if (next) return document.getElementById("name")?.focus();
    setBusy(true);
    try {
      await api("/api/account", { method: "PATCH", body: { name: clean } });
      await loadAccount();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4">
      <Field id="name" label={t("Nom")} error={error}>
        <Input id="name" value={name} maxLength={40} autoComplete="nickname" onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(error)} />
      </Field>
      {failure ? <FormAlert>{failure}</FormAlert> : null}
      <Button type="submit" disabled={busy || name.trim() === account.name} className="self-start">
        {t("Enregistrer")}
      </Button>
    </form>
  );
}
