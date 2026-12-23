"use client";

import * as React from "react";
import { FormAlert } from "@/components/auth/auth-shell";
import { EmptyState, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Kpi } from "@/components/ui/kpi";
import { Label } from "@/components/ui/label";
import { api, errorText } from "@/lib/client/api";
import { useNow } from "@/lib/client/use-now";
import { useResource } from "@/lib/client/use-resource";
import { EMPTY, formatDate, formatDateTime, formatMAD } from "@/lib/format";
import { comma, t } from "@/lib/i18n";
import { useAuth } from "@/lib/stores/auth";

type Role = "member" | "admin" | "principal";
interface Member {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
  lastSeen: string | null;
  value: number | null;
  trades: number;
  lessons: number;
}
const ROLES: Record<Role, string> = { member: "Membre", admin: "Administrateur", principal: "Administrateur principal" };
const WEEK = 7 * 86_400_000;
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function AdminPage() {
  const { status, account } = useAuth();
  const allowed = status === "signed-in" && account?.isAdmin === true;
  const { data, error, reload } = useResource<{ isPrincipal: boolean; users: Member[] }>(allowed ? "/api/admin/users" : null);
  const [query, setQuery] = React.useState("");
  const now = useNow();

  if (!allowed) {
    const waiting = status === "loading" || (status === "signed-in" && !account);
    return (
      <>
        <PageHeader title={t("Administration")} />
        {waiting ? <EmptyState>{t("Vérification de vos droits.")}</EmptyState> : <EmptyState href="/tableau-de-bord" action={t("Revenir au tableau de bord")}>{t("Cette page est réservée aux administrateurs.")}</EmptyState>}
      </>
    );
  }
  const users = data?.users ?? [];
  const q = fold(query.trim());
  const shown = users.filter((u) => !q || fold(`${u.name} ${u.email}`).includes(q)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const recent = (iso: string | null) => Boolean(iso && now && now.getTime() - Date.parse(iso) < WEEK);
  return (
    <>
      <PageHeader title={t("Administration")} description={data?.isPrincipal ? t("Vous gérez les rôles, les accès et les comptes.") : t("Vous consultez l'activité. Les rôles et les suppressions reviennent aux administrateurs principaux.")} />
      {!data ? (
        error ? (
          <EmptyState action={t("Réessayer")} onAction={reload}>
            {errorText(error)}
          </EmptyState>
        ) : (
          <EmptyState className="min-h-96">{t("Chargement des comptes.")}</EmptyState>
        )
      ) : (
        <>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
            <Kpi label="Comptes" value={users.length} />
            <Kpi label="Nouveaux cette semaine" value={users.filter((u) => recent(u.createdAt)).length} />
            <Kpi label="Connectés cette semaine" value={users.filter((u) => recent(u.lastSeen)).length} />
          </div>
          <div className="mt-10 flex max-w-sm flex-col gap-2">
            <Label htmlFor="member-q">{t("Rechercher un membre")}</Label>
            <Input id="member-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Nom ou adresse e-mail")} />
          </div>
          {shown.length === 0 ? (
            <EmptyState className="mt-6">{t("Aucun compte ne correspond.")}</EmptyState>
          ) : (
            <ul className="mt-6 divide-y border-y">
              {shown.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium">{u.name || u.email}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {t(ROLES[u.role])}{comma()}{t("inscrit le {date}", { date: formatDate(u.createdAt) })}
                    </p>
                  </div>
                  <MemberDialog key={`${u.role}-${u.name}`} user={u} canManage={data.isPrincipal} onSaved={reload} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function MemberDialog({ user, canManage, onSaved }: { user: Member; canManage: boolean; onSaved: () => void }) {
  const [name, setName] = React.useState(user.name);
  const [password, setPassword] = React.useState("");
  const [message, setMessage] = React.useState<{ text: string; tone: "error" | "info" } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const act = (body: object) => api("/api/admin/users", { body: { ...body, id: user.id } });
  async function run(body: object, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      await act(body);
      setMessage({ text: done, tone: "info" });
      setPassword("");
      onSaved();
    } catch (e) {
      setMessage({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  }
  const facts: [string, string][] = [
    [t("Rôle"), t(ROLES[user.role])],
    [t("Dernière connexion"), user.lastSeen ? formatDateTime(user.lastSeen) : EMPTY],
    [t("Portefeuille"), user.value === null ? EMPTY : formatMAD(user.value, { decimals: 0 })],
    [t("Opérations"), String(user.trades)],
    [t("Modules validés"), String(user.lessons)],
  ];
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">{canManage && user.role !== "principal" ? t("Gérer") : t("Consulter")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{user.name || user.email}</DialogTitle>
          <DialogDescription className="break-all">{user.email}</DialogDescription>
        </DialogHeader>
        <dl className="divide-y border-y text-base">
          {facts.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-end">{v}</dd>
            </div>
          ))}
        </dl>
        {canManage ? (
          <>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run({ action: "rename", name: name.trim() }, t("Le nom a été changé."));
              }}
            >
              <Field id="admin-name" label={t("Nom affiché")} className="flex-1">
                <Input id="admin-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Button type="submit" variant="outline" disabled={busy || name.trim().length < 2 || name.trim() === user.name}>
                {t("Renommer")}
              </Button>
            </form>
            {user.role === "principal" ? null : (
              <>
                <form
                  className="flex items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run({ action: "password", password }, t("Le mot de passe a été changé. Transmettez-le par un canal sûr."));
                  }}
                >
                  <Field id="admin-password" label={t("Nouveau mot de passe, 8 caractères min.")} className="flex-1">
                    <Input id="admin-password" type="text" autoComplete="off" dir="ltr" value={password} maxLength={72} onChange={(e) => setPassword(e.target.value)} />
                  </Field>
                  <Button type="submit" variant="outline" disabled={busy || password.length < 8}>
                    {t("Changer")}
                  </Button>
                </form>
                <div className="flex flex-wrap gap-2 border-t pt-4">
                  <Button variant="outline" disabled={busy} onClick={() => void run({ action: "role", role: user.role === "admin" ? "member" : "admin" }, t("Le rôle a été changé."))}>
                    {user.role === "admin" ? t("Retirer les droits d'administration") : t("Nommer administrateur")}
                  </Button>
                  <Confirm
                    trigger={<Button variant="outline">{t("Supprimer le compte")}</Button>}
                    title={t("Supprimer le compte de {name} ?", { name: user.name || user.email })}
                    description={t("Toutes ses données seront effacées. Cette action est définitive.")}
                    action={t("Supprimer définitivement")}
                    onConfirm={async () => {
                      await act({ action: "delete" });
                      onSaved();
                    }}
                  />
                </div>
              </>
            )}
          </>
        ) : null}
        {message ? <FormAlert tone={message.tone}>{message.text}</FormAlert> : null}
      </DialogContent>
    </Dialog>
  );
}
