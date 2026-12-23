"use client";

import * as React from "react";
import { Num } from "@/components/simulators/simulators-page";
import { formatMAD, formatPercent } from "@/lib/format";
import { t } from "@/lib/i18n";
import { saleBreakdown, targetPrice } from "@/lib/trading/engine";

/** Exemple calculé en direct par le moteur du portefeuille : les montants de départ sont modifiables et annoncés comme tels. */
export function SaleCalculator() {
  const [qty, setQty] = React.useState(50);
  const [bought, setBought] = React.useState(400);
  const [sold, setSold] = React.useState(460);
  const [goal, setGoal] = React.useState(10);
  const s = saleBreakdown(qty, sold, bought);
  const cost = qty * bought;
  const net = (s.net - cost) / cost;
  const rows: [string, string][] = [
    [t("Montant de la vente"), formatMAD(s.gross)],
    [t("Plus ou moins-value"), formatMAD(s.gain, { signed: true })],
    [t("Impôt de 15 % sur le gain"), formatMAD(-s.tax)],
  ];
  return (
    <div className="grid gap-x-12 gap-y-8 rounded-3xl border p-4 sm:p-8 lg:grid-cols-2">
      <div className="grid min-w-0 content-start gap-5 sm:grid-cols-2">
        <Num id="c-qty" label={t("Nombre d'actions")} value={qty} onChange={setQty} min={1} max={1_000_000} integer />
        <Num id="c-goal" label={t("Gain net visé")} value={goal} onChange={setGoal} min={0} max={500} suffix="%" decimals={1} />
        <Num id="c-bought" label={t("Cours d'achat")} value={bought} onChange={setBought} min={0.01} max={1_000_000} suffix="MAD" />
        <Num id="c-sold" label={t("Cours de vente")} value={sold} onChange={setSold} min={0.01} max={1_000_000} suffix="MAD" />
        <p className="text-sm text-muted-foreground sm:col-span-2">{t("Montants d'exemple : remplacez-les par les vôtres. Frais de courtage non compris.")}</p>
      </div>
      <div aria-live="polite" className="min-w-0">
        <dl>
          <dt className="caption text-muted-foreground">{t("Vous recevez")}</dt>
          <dd className="font-display mt-1 text-3xl sm:text-5xl">{formatMAD(s.net)}</dd>
        </dl>
        <dl className="mt-6 divide-y border-y text-base">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="font-medium whitespace-nowrap">{v}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-muted-foreground">{t("Rendement net")}</dt>
            <dd className="font-medium">{formatPercent(net, { signed: true })}</dd>
          </div>
        </dl>
        <p className="mt-4 text-base">
          {t("Pour gagner {goal} après impôt, il faut vendre à {price} au moins.", { goal: formatPercent(goal / 100, { decimals: 1, minDecimals: 0 }), price: formatMAD(targetPrice(bought, goal / 100)) })}
        </p>
      </div>
    </div>
  );
}
