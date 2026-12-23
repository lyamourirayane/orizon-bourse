"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormAlert } from "@/components/auth/auth-shell";
import { Choice } from "@/components/market/market-page";
import { Change } from "@/components/market/bits";
import { EmptyState, PageHeader, Section, TEXT_LINK } from "@/components/layout/page";
import { accountHref } from "@/components/portfolio/account-gate";
import { Num } from "@/components/simulators/simulators-page";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, errorText } from "@/lib/client/api";
import { useNow } from "@/lib/client/use-now";
import { useResource } from "@/lib/client/use-resource";
import { formatDate, formatDateTime, formatMAD } from "@/lib/format";
import { comma, t, tn } from "@/lib/i18n";
import { fromLocalField, toLocalField } from "@/lib/leagues-time";
import { leagueStatus, type League, type RankingRow } from "@/lib/trading/leaderboard";
import { START_CAPITAL } from "@/lib/trading/engine";
import { useAuth } from "@/lib/stores/auth";
import { loadWallets } from "@/lib/stores/wallet";
import { cn } from "@/lib/utils";

interface Ranking {
  rows: RankingRow[];
  total: number;
  asOf: string | null;
  stale: boolean;
}

export function RankingPage() {
  const router = useRouter();
  const selected = useSearchParams().get("ligue");
  const { status, account } = useAuth();
  const open = status === "signed-in" || status === "signed-out";
  const leagues = useResource<{ leagues: League[] }>(open ? "/api/leagues" : null);
  const ranking = useResource<Ranking>(open ? `/api/leaderboard${selected ? `?league=${selected}` : ""}` : null);
  const list = leagues.data?.leagues ?? [];
  const league = list.find((l) => l.id === selected);
  const refresh = () => {
    leagues.reload();
    ranking.reload();
  };

  return (
    <>
      <PageHeader title={t("Classement et ligues")} description={t("Les portefeuilles virtuels des membres, classés par performance, et des ligues à durée limitée.")} actions={account?.isAdmin ? <LeagueDialog onSaved={refresh} /> : null} />
      {status === "disabled" ? (
        <EmptyState href="/bourse" action={t("Parcourir la cote")}>
          {t("Les comptes ne sont pas encore activés sur ce site : le classement et les ligues ouvriront avec eux.")}
        </EmptyState>
      ) : (
        <>
          <Choice
            id="league"
            className="mb-6 max-w-sm"
            label={t("Classement affiché")}
            value={league?.id ?? "main"}
            onChange={(v) => router.replace(v === "main" ? "/classement" : `/classement?ligue=${v}`, { scroll: false })}
            options={[["main", t("Classement général")], ...list.map((l): [string, string] => [l.id, l.name])]}
          />
          {ranking.data ? (
            <>
              <RankingTable data={ranking.data} />
              {status === "signed-out" ? (
                <p className="mt-6 text-base text-muted-foreground">
                  {t("Pour y figurer, ouvrez un portefeuille virtuel.")}{" "}
                  <Link href={accountHref("/inscription", "/portefeuille")} className={TEXT_LINK}>
                    {t("Créer un compte gratuit")}
                  </Link>
                </p>
              ) : null}
            </>
          ) : ranking.error ? (
            <EmptyState action={t("Réessayer")} onAction={ranking.reload}>
              {errorText(ranking.error)}
            </EmptyState>
          ) : (
            <EmptyState className="min-h-64">{t("Chargement du classement.")}</EmptyState>
          )}
          <Section title={t("Les ligues")} note={t("Chaque ligue ouvre un portefeuille à part, avec le même capital pour tous.")}>
            {leagues.data ? (
              list.length === 0 ? (
                <EmptyState>{t("Aucune ligue n'est ouverte pour le moment.")}</EmptyState>
              ) : (
                <ul className="divide-y border-y">
                  {list.map((l) => (
                    <LeagueRow key={l.id} league={l} onChange={refresh} />
                  ))}
                </ul>
              )
            ) : leagues.error ? (
              <EmptyState action={t("Réessayer")} onAction={leagues.reload}>
                {errorText(leagues.error)}
              </EmptyState>
            ) : (
              <EmptyState>{t("Chargement des ligues.")}</EmptyState>
            )}
          </Section>
        </>
      )}
    </>
  );
}

function RankingTable({ data }: { data: Ranking }) {
  if (data.rows.length === 0) return <EmptyState>{t("Aucun participant pour le moment.")}</EmptyState>;
  return (
    <>
      <table className="w-full table-fixed text-base sm:table-auto">
        <thead>
          <tr className="border-y text-sm text-muted-foreground">
            <th scope="col" className="w-14 py-2 text-start font-medium">{t("Rang")}</th>
            <th scope="col" className="py-2 text-start font-medium">{t("Membre")}</th>
            <th scope="col" className="hidden py-2 ps-4 text-end font-medium md:table-cell">{t("Liquidités")}</th>
            <th scope="col" className="hidden py-2 ps-4 text-end font-medium sm:table-cell">{t("Valeur")}</th>
            <th scope="col" className="w-32 py-2 ps-4 text-end font-medium">{t("Performance")}</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={`${r.rank}-${i}`} className={cn("border-b", r.self && "bg-brand-soft font-medium")}>
              <td className="py-3">{r.rank}</td>
              <th scope="row" className="truncate py-3 text-start font-[inherit]">
                {r.name}
                {r.self ? ` (${t("vous")})` : ""}
              </th>
              <td className="hidden py-3 ps-4 text-end md:table-cell">{formatMAD(r.cash, { decimals: 0 })}</td>
              <td className="hidden py-3 ps-4 text-end sm:table-cell">{formatMAD(r.value, { decimals: 0 })}</td>
              <td className="py-3 ps-4 text-end">
                <Change value={r.performance * 100} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm text-muted-foreground">
        {tn(data.total, "{n} participant", "{n} participants")}
        {data.asOf ? `${comma()}${t("valorisés aux cours du {time}", { time: formatDateTime(data.asOf) })}` : ""}
      </p>
    </>
  );
}

function LeagueRow({ league, onChange }: { league: League; onChange: () => void }) {
  const now = useNow();
  const { account, status } = useAuth();
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const state = now ? leagueStatus(league, now) : null;
  async function join() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/leagues", { body: { action: "join", id: league.id } });
      await loadWallets();
      onChange();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="text-lg font-semibold tracking-tight">{league.name}</p>
        <p className="text-base text-muted-foreground">
          {t("Du {start} au {end}, {capital} au départ", { start: formatDate(league.startsAt), end: formatDate(league.endsAt), capital: formatMAD(league.startCapital, { decimals: 0 }) })}
        </p>
        <p className="text-sm text-muted-foreground">
          <span className={cn("font-medium", state === "running" && "text-positive")}>{state === "running" ? t("En cours") : state === "upcoming" ? t("À venir") : state === "ended" ? t("Terminée") : " "}</span>{comma()}{tn(league.entrants, "{n} participant", "{n} participants")}
        </p>
        {error ? <p role="alert" className="mt-1 text-sm text-negative">{error}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {league.joined ? (
          <Link href={`/portefeuille?ligue=${league.id}`} className={TEXT_LINK}>
            {t("Ouvrir mon portefeuille de ligue")}
          </Link>
        ) : state !== "running" && state !== "upcoming" ? null : status === "signed-out" ? (
          <Button asChild>
            <Link href={accountHref("/inscription", "/classement")}>{t("Rejoindre")}</Link>
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => void join()}>
            {t("Rejoindre")}
          </Button>
        )}
        {account?.isAdmin ? <LeagueDialog league={league} onSaved={onChange} /> : null}
        {account?.isPrincipal ? (
          <Confirm
            trigger={<Button variant="outline" size="sm">{t("Supprimer")}</Button>}
            title={t("Supprimer la ligue {name} ?", { name: league.name })}
            description={t("Les portefeuilles de ligue de tous les participants seront effacés. Cette action est définitive.")}
            action={t("Supprimer la ligue")}
            onConfirm={async () => {
              await api("/api/leagues", { body: { action: "delete", id: league.id } });
              await loadWallets();
              onChange();
            }}
          />
        ) : null}
      </div>
    </li>
  );
}

function LeagueDialog({ league, onSaved }: { league?: League; onSaved: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState(league?.name ?? "");
  const [start, setStart] = React.useState(league ? toLocalField(league.startsAt) : "");
  const [end, setEnd] = React.useState(league ? toLocalField(league.endsAt) : "");
  const [capital, setCapital] = React.useState(START_CAPITAL);
  const [errors, setErrors] = React.useState<{ name?: string; start?: string; end?: string }>({});
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const startsAt = fromLocalField(start);
    const endsAt = fromLocalField(end);
    const next: typeof errors = {};
    if (name.trim().length < 3 || name.trim().length > 60) next.name = "Le nom doit compter entre 3 et 60 caractères.";
    if (!startsAt) next.start = "Indiquez une date et une heure de début.";
    if (!endsAt) next.end = "Indiquez une date et une heure de fin.";
    else if (startsAt && endsAt <= startsAt) next.end = "La date de fin doit suivre la date de début.";
    setErrors(next);
    const first = (["name", "start", "end"] as const).find((k) => next[k]);
    if (first) return document.getElementById(`league-${first}`)?.focus();
    setBusy(true);
    setFailure(null);
    try {
      await api("/api/leagues", { body: league ? { action: "update", id: league.id, name: name.trim(), startsAt, endsAt } : { action: "create", name: name.trim(), startsAt, endsAt, startCapital: capital } });
      setOpen(false);
      onSaved();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={league ? "outline" : "default"} size={league ? "sm" : "default"}>
          {league ? t("Modifier") : t("Créer une ligue")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{league ? t("Modifier la ligue") : t("Créer une ligue")}</DialogTitle>
          <DialogDescription>{t("Les heures sont celles de Casablanca.")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} noValidate className="flex flex-col gap-4">
          <Field id="league-name" label={t("Nom de la ligue")} error={errors.name}>
            <Input id="league-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
          </Field>
          <Field id="league-start" label={t("Début")} error={errors.start}>
            <Input id="league-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} aria-invalid={Boolean(errors.start)} />
          </Field>
          <Field id="league-end" label={t("Fin")} error={errors.end}>
            <Input id="league-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} aria-invalid={Boolean(errors.end)} />
          </Field>
          {league ? (
            <p className="text-sm text-muted-foreground">{t("Le capital de départ ne change plus une fois la ligue créée.")}</p>
          ) : (
            <Num id="league-capital" label={t("Capital de départ")} value={capital} onChange={setCapital} min={1_000} max={100_000_000} suffix="MAD" decimals={0} />
          )}
          {failure ? <FormAlert>{failure}</FormAlert> : null}
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {league ? t("Enregistrer") : t("Créer la ligue")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
