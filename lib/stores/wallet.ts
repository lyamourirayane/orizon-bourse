"use client";

import { create } from "zustand";
import { ApiFailure, api } from "@/lib/client/api";
import type { OrderInput, Trade, WalletState } from "@/lib/trading/engine";
import { useMarket } from "./market";

export interface Wallet {
  id: string;
  leagueId: string | null;
  leagueName: string | null;
  window: { startsAt: string; endsAt: string } | null;
  startCapital: number;
  state: WalletState;
}
export interface OrderOutcome {
  outcome: "filled" | "queued";
  trade: Trade | null;
}

/** Portefeuilles du compte connecté. Ils vivent sur le serveur, qui exécute les ordres : vide sans compte. */
export const useWallets = create<{ wallets: Wallet[]; error: string | null }>()(() => ({ wallets: [], error: null }));

export async function loadWallets(): Promise<void> {
  try {
    const { wallets } = await api<{ wallets: Wallet[] }>("/api/wallets");
    useWallets.setState({ wallets, error: null });
  } catch (e) {
    useWallets.setState({ error: e instanceof ApiFailure ? e.code : "server" });
  }
}

/** À chaque relevé de cours : relit les portefeuilles qui ont un ordre en attente, le serveur a pu l'exécuter. */
export function onMarketUpdate(): void {
  const { status, stale } = useMarket.getState();
  if (status === "ready" && !stale && useWallets.getState().wallets.some((w) => w.state.orders.length > 0)) void loadWallets();
}

const post = async <R>(body: object): Promise<R> => {
  const res = await api<{ wallet: Wallet; result: R }>("/api/wallets", { body });
  useWallets.setState((s) => ({ wallets: s.wallets.map((w) => (w.id === res.wallet.id ? res.wallet : w)) }));
  return res.result;
};

export const submitOrder = async (walletId: string, order: OrderInput): Promise<OrderOutcome> =>
  (await post<OrderOutcome | null>({ action: "order", walletId, order })) ?? { outcome: "queued", trade: null };
export const cancelOrder = (walletId: string, orderId: string): Promise<void> => post({ action: "cancel", walletId, orderId });
export const dismissRejected = (walletId: string): Promise<void> => post({ action: "dismiss", walletId });
export const resetWallet = (walletId: string): Promise<void> => post({ action: "reset", walletId });
