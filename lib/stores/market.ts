"use client";

import { create } from "zustand";
import { api } from "@/lib/client/api";
import { sessionAt } from "@/lib/market/session";
import type { History, Quotes } from "@/lib/market/quotes";

interface MarketState {
  status: "loading" | "ready" | "error";
  quotes: Quotes;
  history: History;
  asOf: string | null;
  stale: boolean;
}

export const useMarket = create<MarketState>()(() => ({ status: "loading", quotes: {}, history: {}, asOf: null, stale: false }));

const MAX_AGE = 15 * 60_000;
/** Cours trop vieux pour exécuter un ordre : source en panne, ou onglet resté ouvert depuis une autre séance. */
export const isOutdated = (m: Pick<MarketState, "stale" | "asOf">, now: Date): boolean => m.stale || !m.asOf || now.getTime() - Date.parse(m.asOf) > MAX_AGE;

export async function loadMarket(): Promise<void> {
  try {
    const m = await api<Omit<MarketState, "status">>("/api/quotes");
    useMarket.setState({ ...m, status: Object.keys(m.quotes).length ? "ready" : "error" });
  } catch {
    // On garde les cours déjà affichés, signalés comme anciens.
    useMarket.setState((s) => ({ status: Object.keys(s.quotes).length ? "ready" : "error", stale: true }));
  }
}

/** Relève les cours toutes les minutes en séance, toutes les dix minutes sinon, et seulement si l'onglet est visible. */
export function startMarket(): () => void {
  let timer = 0;
  let last = 0;
  const tick = async () => {
    window.clearTimeout(timer);
    const wait = sessionAt(new Date()).open ? 60_000 : 600_000;
    if (document.visibilityState === "visible" && Date.now() - last >= wait - 1_000) {
      last = Date.now();
      await loadMarket();
      if (useMarket.getState().status === "error") last = Date.now() - wait + 30_000;
    }
    timer = window.setTimeout(() => void tick(), 15_000);
  };
  const onVisible = () => document.visibilityState === "visible" && void tick();
  document.addEventListener("visibilitychange", onVisible);
  void tick();
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
