"use client";

import * as React from "react";
import { Choice } from "@/components/market/market-page";
import { FormAlert } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { errorText } from "@/lib/client/api";
import { useNow, useSession } from "@/lib/client/use-now";
import { EMPTY, formatMAD, formatNumber, parseAmount } from "@/lib/format";
import { t, tn } from "@/lib/i18n";
import { COMPANIES, companyName } from "@/lib/market/companies";
import { reaches, reserved, saleBreakdown, type OrderType, type Side } from "@/lib/trading/engine";
import { isOutdated, useMarket } from "@/lib/stores/market";
import { submitOrder, type Wallet } from "@/lib/stores/wallet";

const BY_NAME = [...COMPANIES].sort((a, b) => a.name.localeCompare(b.name, "fr"));

/** Passage d'ordre. Le détail affiché vient du même calcul que l'exécution. */
export function OrderForm({ wallets, walletId, code: fixedCode, side: initialSide = "buy", onDone }: { wallets: Wallet[]; walletId: string; code?: string; side?: Side; onDone?: () => void }) {
  const id = React.useId();
  const market = useMarket();
  const { quotes } = market;
  const session = useSession();
  const now = useNow();
  const stale = now !== null && isOutdated(market, now);
  const [target, setTarget] = React.useState(walletId);
  const [side, setSide] = React.useState<Side>(initialSide);
  const [type, setType] = React.useState<OrderType>("market");
  const [code, setCode] = React.useState(fixedCode ?? "");
  const [qtyText, setQty] = React.useState("");
  const [limitText, setLimit] = React.useState("");
  const [errors, setErrors] = React.useState<{ code?: string; qty?: string; limit?: string }>({});
  const [failure, setFailure] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  // Un même envoi rejoué garde son identifiant : le serveur ne le passe pas deux fois.
  const orderId = React.useRef<string | null>(null);

  const wallet = wallets.find((w) => w.id === target) ?? wallets[0];
  const { state } = wallet;
  const priceOf = (c: string) => quotes[c]?.price ?? null;
  const engaged = reserved(state, priceOf);
  const price = code ? priceOf(code) : null;
  const held = state.holdings[code];
  const freeShares = (held?.qty ?? 0) - (engaged.shares[code] ?? 0);
  const freeCash = state.cash - engaged.cash;
  const qty = parseAmount(qtyText);
  const limit = parseAmount(limitText);
  const immediate = Boolean(session?.open) && !stale && price !== null && (type === "market" || (limit !== null && reaches({ side, limit }, price)));
  const unit = immediate || type === "market" ? price : limit;
  const amount = qty && unit ? qty * unit : null;
  const sale = side === "sell" && qty && unit && held ? saleBreakdown(qty, unit, held.avg) : null;

  const edit = (fn: () => void) => {
    fn();
    setErrors({});
    setFailure(null);
    setDone(null);
    orderId.current = null;
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!code) next.code = "Choisissez une société cotée.";
    if (qty === null || !Number.isInteger(qty) || qty < 1) next.qty = "Indiquez un nombre entier d'actions, à partir de 1.";
    if (type === "limit" && (limit === null || limit <= 0)) next.limit = "Indiquez un cours limite supérieur à zéro.";
    setErrors(next);
    setFailure(null);
    setDone(null);
    const first = (["code", "qty", "limit"] as const).find((k) => next[k]);
    if (first) return document.getElementById(`${id}-${first}`)?.focus();
    setBusy(true);
    orderId.current ??= crypto.randomUUID();
    try {
      const res = await submitOrder(wallet.id, { id: orderId.current, side, type, code, qty: qty!, limit: type === "limit" ? limit : null });
      const vars = { qty: formatNumber(qty!, { decimals: 0 }), name: companyName(code), price: formatMAD(res.trade?.price ?? 0) };
      setDone(
        res.outcome === "queued"
          ? t("Votre ordre est enregistré. Il s'exécutera dès que la séance et le cours le permettront.")
          : side === "buy"
            ? t("Achat exécuté : {qty} {name} à {price}.", vars)
            : t("Vente exécutée : {qty} {name} à {price}.", vars),
      );
      orderId.current = null;
      setQty("");
      onDone?.();
    } catch (err) {
      setFailure(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-w-0 flex-col gap-5">
      {wallets.length > 1 ? (
        <Choice id={`${id}-wallet`} label={t("Portefeuille")} value={wallet.id} onChange={(v) => edit(() => setTarget(v))} options={wallets.map((w) => [w.id, w.leagueName ?? t("Portefeuille principal")])} />
      ) : null}
      <Segmented value={side} onValueChange={(v) => edit(() => setSide(v))} label={t("Sens de l'ordre")} options={[{ value: "buy", label: "Acheter" }, { value: "sell", label: "Vendre" }]} />
      {fixedCode ? null : (
        <div>
          <Choice
            id={`${id}-code`}
            label={t("Société")}
            value={code}
            placeholder={t("Choisir une société")}
            onChange={(v) => edit(() => setCode(v))}
            options={(side === "sell" ? BY_NAME.filter((c) => state.holdings[c.code]) : BY_NAME).map((c) => [c.code, c.name])}
          />
          {errors.code ? (
            <p role="alert" className="mt-2 text-sm text-negative">
              {t(errors.code)}
            </p>
          ) : null}
        </div>
      )}
      <Field
        id={`${id}-qty`}
        label={t("Nombre d'actions")}
        error={errors.qty}
        hint={side === "sell" ? (code ? tn(Math.max(freeShares, 0), "{n} action disponible", "{n} actions disponibles") : undefined) : price ? t("Au plus {n} avec vos liquidités", { n: formatNumber(Math.max(Math.floor(freeCash / (unit || price)), 0), { decimals: 0 }) }) : undefined}
      >
        <Input id={`${id}-qty`} inputMode="numeric" autoComplete="off" value={qtyText} onChange={(e) => edit(() => setQty(e.target.value))} aria-invalid={Boolean(errors.qty)} aria-describedby={errors.qty ? `${id}-qty-error` : `${id}-qty-hint`} />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="caption text-muted-foreground">{t("Type d'ordre")}</span>
        <Segmented value={type} onValueChange={(v) => edit(() => setType(v))} label={t("Type d'ordre")} options={[{ value: "market", label: "Au marché" }, { value: "limit", label: "À cours limité" }]} />
      </div>
      {type === "limit" ? (
        <Field id={`${id}-limit`} label={t("Cours limite, en dirhams")} error={errors.limit} hint={side === "buy" ? t("L'achat se fait à ce cours ou moins cher.") : t("La vente se fait à ce cours ou plus cher.")}>
          <Input id={`${id}-limit`} inputMode="decimal" autoComplete="off" value={limitText} onChange={(e) => edit(() => setLimit(e.target.value))} aria-invalid={Boolean(errors.limit)} aria-describedby={errors.limit ? `${id}-limit-error` : `${id}-limit-hint`} />
        </Field>
      ) : null}

      <dl className="divide-y border-y text-base">
        <Line label={t("Cours affiché")} value={price === null ? EMPTY : formatMAD(price)} />
        {side === "buy" ? (
          <>
            <Line label={t("Coût estimé")} value={amount === null ? EMPTY : formatMAD(amount)} strong />
            <Line label={t("Liquidités disponibles")} value={formatMAD(freeCash)} />
          </>
        ) : (
          <>
            <Line label={t("Montant de la vente")} value={sale ? formatMAD(sale.gross) : EMPTY} />
            <Line label={t("Plus ou moins-value")} value={sale ? formatMAD(sale.gain, { signed: true }) : EMPTY} />
            <Line label={t("Impôt de 15 % sur le gain")} value={sale ? formatMAD(-sale.tax) : EMPTY} />
            <Line label={t("Vous recevez")} value={sale ? formatMAD(sale.net) : EMPTY} strong />
          </>
        )}
      </dl>
      {session && !immediate ? (
        <p className="text-sm text-muted-foreground">
          {!session.open ? t("La Bourse est fermée : l'ordre attendra l'ouverture et s'exécutera au cours du moment.") : stale ? t("Les cours ne sont pas à jour : l'ordre attendra le prochain relevé.") : type === "limit" && limit ? t("Le cours n'a pas atteint votre limite : l'ordre restera en attente.") : null}
        </p>
      ) : null}
      {failure ? <FormAlert>{failure}</FormAlert> : null}
      {done ? <FormAlert tone="info">{done}</FormAlert> : null}
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? t("Envoi de l'ordre") : side === "buy" ? t("Passer l'ordre d'achat") : t("Passer l'ordre de vente")}
      </Button>
    </form>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? "font-semibold" : undefined}>{value}</dd>
    </div>
  );
}
